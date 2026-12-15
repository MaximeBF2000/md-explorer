//! Installs the `mdeditor` terminal command and the Finder "Open in MDExplorer" Quick Action.

use crate::error::{AppError, AppResult};
use serde::Serialize;
use std::os::unix::fs::PermissionsExt;
use std::path::{Path, PathBuf};

const CLI_SCRIPT: &str = include_str!("../../scripts/mdeditor");
const CLI_NAME: &str = "mdeditor";
const QUICK_ACTION_NAME: &str = "Open in MDExplorer.workflow";
const WORKFLOW_INFO: &str = include_str!("quick_action/Info.plist");
const WORKFLOW_DOCUMENT: &str = include_str!("quick_action/document.wflow");

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ShellIntegrationStatus {
    cli_path: Option<String>,
    quick_action_installed: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CliInstall {
    path: String,
    /// False when the folder is not on the user's PATH (they need to add it).
    on_path: bool,
}

fn home() -> AppResult<PathBuf> {
    dirs::home_dir().ok_or_else(|| AppError::msg("No home folder"))
}

/// Folders tried for the command, in order. The first writable one is used.
fn cli_candidates() -> AppResult<Vec<PathBuf>> {
    Ok(vec![
        PathBuf::from("/opt/homebrew/bin"),
        PathBuf::from("/usr/local/bin"),
        home()?.join(".local/bin"),
    ])
}

fn quick_action_dir() -> AppResult<PathBuf> {
    Ok(home()?.join("Library/Services").join(QUICK_ACTION_NAME))
}

#[tauri::command]
pub fn shell_integration_status() -> AppResult<ShellIntegrationStatus> {
    let cli_path = cli_candidates()?
        .into_iter()
        .map(|dir| dir.join(CLI_NAME))
        .find(|p| p.is_file())
        .map(|p| p.to_string_lossy().into_owned());
    Ok(ShellIntegrationStatus {
        cli_path,
        quick_action_installed: quick_action_dir()?.join("Contents/document.wflow").is_file(),
    })
}

#[tauri::command]
pub fn install_cli() -> AppResult<CliInstall> {
    for dir in cli_candidates()? {
        if dir.starts_with(home()?) {
            std::fs::create_dir_all(&dir)?;
        }
        if !is_writable_dir(&dir) {
            continue;
        }
        let target = dir.join(CLI_NAME);
        std::fs::write(&target, CLI_SCRIPT)?;
        std::fs::set_permissions(&target, std::fs::Permissions::from_mode(0o755))?;
        let on_path = std::env::var("PATH")
            .unwrap_or_default()
            .split(':')
            .any(|p| Path::new(p) == dir)
            || !dir.starts_with(home()?);
        return Ok(CliInstall { path: target.to_string_lossy().into_owned(), on_path });
    }
    Err(AppError::msg("No writable folder found for the mdeditor command."))
}

#[tauri::command]
pub fn install_quick_action() -> AppResult<String> {
    let dir = quick_action_dir()?;
    let contents = dir.join("Contents");
    std::fs::create_dir_all(&contents)?;
    std::fs::write(contents.join("Info.plist"), WORKFLOW_INFO)?;
    std::fs::write(contents.join("document.wflow"), WORKFLOW_DOCUMENT)?;
    // Ask macOS to pick up the new service right away.
    enable_in_finder_menus();
    Ok(dir.to_string_lossy().into_owned())
}

/// Services key macOS uses for a workflow, as stored in the `pbs` preferences.
const SERVICE_KEY: &str = "\"(null) - Open in MDExplorer - runWorkflowAsService\"";

/// Turns the Quick Action on in Finder's "Quick Actions" submenu and the Services menu
/// (new workflows start hidden from the Quick Actions submenu), then refreshes the cache.
fn enable_in_finder_menus() {
    let defaults = |args: &[&str]| {
        let _ = std::process::Command::new("/usr/bin/defaults").args(args).status();
    };
    defaults(&["write", "pbs", "FinderActive", "-dict-add", SERVICE_KEY, "-bool", "true"]);
    defaults(&[
        "write",
        "pbs",
        "NSServicesStatus",
        "-dict-add",
        SERVICE_KEY,
        "{ enabled_context_menu = 1; enabled_services_menu = 1; presentation_modes = { ContextMenu = 1; ServicesMenu = 1; FinderPreview = 1; }; }",
    ]);
    let pbs = "/System/Library/CoreServices/pbs";
    let _ = std::process::Command::new(pbs).arg("-flush").status();
    let _ = std::process::Command::new(pbs).arg("-update").status();
}

fn is_writable_dir(dir: &Path) -> bool {
    if !dir.is_dir() {
        return false;
    }
    let probe = dir.join(".mdexplorer-write-test");
    let ok = std::fs::write(&probe, b"").is_ok();
    let _ = std::fs::remove_file(&probe);
    ok
}
