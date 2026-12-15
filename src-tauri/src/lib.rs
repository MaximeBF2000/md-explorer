//! MDExplorer: a markdown-first file explorer for macOS.

mod ai;
mod dictation;
mod error;
mod fs;
mod menu;
mod search;
mod shell_integration;
mod watcher;
mod windows;

use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::Duration;
use tauri::{Manager, RunEvent, WindowEvent};

/// How long to wait at launch for Finder or `mdeditor` to say what to open before showing
/// the default window.
const LAUNCH_OPEN_GRACE: Duration = Duration::from_millis(450);

pub fn run() {
    let opened_something = Arc::new(AtomicBool::new(false));

    let app = tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .manage(windows::WindowRegistry::default())
        .manage(watcher::WatcherRegistry::default())
        .manage(search::SearchIndex::default())
        .manage(ai::AiRequests::default())
        .manage(dictation::DictationState::default())
        .menu(|app| menu::build(app))
        .on_menu_event(|app, event| menu::handle(app, event.id().as_ref()))
        .on_window_event(|window, event| {
            if let WindowEvent::Focused(true) = event {
                window.state::<windows::WindowRegistry>().note_focused(window.label());
            }
            if let WindowEvent::Destroyed = event {
                let label = window.label();
                window.state::<windows::WindowRegistry>().forget(label);
                window.state::<watcher::WatcherRegistry>().stop(label);
            }
        })
        .invoke_handler(tauri::generate_handler![
            fs::commands::list_dir,
            fs::commands::stat_path,
            fs::commands::read_text_file,
            fs::commands::write_text_file,
            fs::commands::write_binary_file,
            fs::commands::create_file,
            fs::commands::create_dir,
            fs::commands::rename_path,
            fs::commands::duplicate_path,
            fs::commands::trash_paths,
            fs::commands::path_exists,
            watcher::watch_workspace,
            search::fuzzy::search_files,
            search::content::search_content,
            search::index::list_workspace_files,
            ai::ai_list_models,
            ai::ai_chat,
            ai::ai_cancel,
            dictation::commands::dictation_status,
            dictation::commands::dictation_preload,
            dictation::commands::dictation_start,
            dictation::commands::dictation_stop,
            dictation::commands::dictation_cancel,
            dictation::commands::dictation_download_model,
            windows::open_in_window,
            windows::new_window,
            windows::set_window_workspace,
            shell_integration::shell_integration_status,
            shell_integration::install_cli,
            shell_integration::install_quick_action,
        ])
        .setup({
            let opened_something = opened_something.clone();
            move |app| {
                // Paths given on the command line (useful with `pnpm tauri dev -- -- <path>`).
                let paths: Vec<PathBuf> = std::env::args()
                    .skip(1)
                    .filter(|a| !a.starts_with('-'))
                    .map(PathBuf::from)
                    .filter(|p| p.exists())
                    .collect();
                for path in &paths {
                    opened_something.store(true, Ordering::SeqCst);
                    windows::open_path(app.handle(), path);
                }
                let handle = app.handle().clone();
                let opened_something = opened_something.clone();
                tauri::async_runtime::spawn(async move {
                    tokio::time::sleep(LAUNCH_OPEN_GRACE).await;
                    if !opened_something.load(Ordering::SeqCst) && handle.webview_windows().is_empty() {
                        windows::open_empty(&handle, true);
                    }
                });
                Ok(())
            }
        })
        .build(tauri::generate_context!())
        .expect("error while building MDExplorer");

    app.run(move |handle, event| match event {
        // Finder "Open With", the Quick Action and `mdeditor` all arrive here.
        RunEvent::Opened { urls } => {
            for url in urls {
                if let Ok(path) = url.to_file_path() {
                    opened_something.store(true, Ordering::SeqCst);
                    windows::open_path(handle, &path);
                }
            }
        }
        RunEvent::Reopen { has_visible_windows, .. } if !has_visible_windows => {
            windows::open_empty(handle, true);
        }
        _ => {}
    });
}
