//! One window per workspace folder. Opening a folder that already has a window focuses it.

use crate::error::AppResult;
use serde::Serialize;
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU32, Ordering};
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, LogicalPosition, Manager, State, TitleBarStyle, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

#[derive(Default)]
pub struct WindowRegistry {
    /// Workspace root shown by each window, by window label.
    roots: Mutex<HashMap<String, PathBuf>>,
    next_id: AtomicU32,
    /// Label of the window that most recently had focus, for menu commands sent while
    /// no window is focused.
    last_focused: Mutex<Option<String>>,
}

impl WindowRegistry {
    pub fn forget(&self, label: &str) {
        self.roots.lock().unwrap().remove(label);
        let mut last = self.last_focused.lock().unwrap();
        if last.as_deref() == Some(label) {
            *last = None;
        }
    }

    pub fn note_focused(&self, label: &str) {
        *self.last_focused.lock().unwrap() = Some(label.to_string());
    }

    pub fn last_focused(&self) -> Option<String> {
        self.last_focused.lock().unwrap().clone()
    }

    fn window_for_root(&self, root: &Path) -> Option<String> {
        self.roots
            .lock()
            .unwrap()
            .iter()
            .find(|(_, r)| r.as_path() == root)
            .map(|(label, _)| label.clone())
    }
}

/// Handed to the page before it loads, so it knows what to show.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct WindowInit {
    root: Option<String>,
    file: Option<String>,
    /// True for the window opened at launch with nothing to show: it may reopen the last workspace.
    restore: bool,
}

/// Opens `path`: a folder becomes the workspace, a file opens inside its parent folder.
pub fn open_path(app: &AppHandle, path: &Path) {
    let path = std::fs::canonicalize(path).unwrap_or_else(|_| path.to_path_buf());
    let (root, file) = if path.is_dir() {
        (path, None)
    } else {
        let parent = path.parent().map(Path::to_path_buf).unwrap_or_else(|| path.clone());
        (parent, Some(path))
    };

    let registry = app.state::<WindowRegistry>();
    if let Some(label) = registry.window_for_root(&root) {
        if let Some(window) = app.get_webview_window(&label) {
            let _ = window.unminimize();
            let _ = window.set_focus();
            if let Some(file) = &file {
                let _ = window.emit("open-file", file.to_string_lossy());
            }
            return;
        }
    }
    let _ = create_window(app, Some(root), file, false);
}

/// Opens an empty window (the welcome screen).
pub fn open_empty(app: &AppHandle, restore: bool) {
    let _ = create_window(app, None, None, restore);
}

fn create_window(
    app: &AppHandle,
    root: Option<PathBuf>,
    file: Option<PathBuf>,
    restore: bool,
) -> tauri::Result<WebviewWindow> {
    let registry = app.state::<WindowRegistry>();
    let label = format!("workspace-{}", registry.next_id.fetch_add(1, Ordering::SeqCst));
    let init = WindowInit {
        root: root.as_ref().map(|r| r.to_string_lossy().into_owned()),
        file: file.map(|f| f.to_string_lossy().into_owned()),
        restore,
    };
    let script = format!(
        "window.__MDX_INIT__ = {};",
        serde_json::to_string(&init).unwrap_or_else(|_| "{}".into())
    );
    let title = root
        .as_ref()
        .and_then(|r| r.file_name())
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_else(|| "MDExplorer".into());

    let window = WebviewWindowBuilder::new(app, &label, WebviewUrl::App("index.html".into()))
        .title(title)
        .inner_size(1320.0, 860.0)
        .min_inner_size(720.0, 460.0)
        .title_bar_style(TitleBarStyle::Overlay)
        .hidden_title(true)
        .traffic_light_position(LogicalPosition::new(16.0, 20.0))
        .disable_drag_drop_handler()
        .initialization_script(&script)
        .build()?;

    if let Some(root) = root {
        registry.roots.lock().unwrap().insert(label, root);
    }
    Ok(window)
}

/// Opens a folder or file in its own window (or focuses the window already showing it).
#[tauri::command]
pub fn open_in_window(app: AppHandle, path: String) {
    open_path(&app, Path::new(&path));
}

#[tauri::command]
pub fn new_window(app: AppHandle) {
    open_empty(&app, false);
}

/// The page tells us which folder it now shows (after "Open Folder…" in the same window).
#[tauri::command]
pub fn set_window_workspace(
    window: WebviewWindow,
    root: Option<String>,
    registry: State<'_, WindowRegistry>,
) -> AppResult<()> {
    let mut roots = registry.roots.lock().unwrap();
    match root {
        Some(root) => {
            let name = Path::new(&root)
                .file_name()
                .map(|n| n.to_string_lossy().into_owned())
                .unwrap_or_else(|| root.clone());
            let _ = window.set_title(&name);
            roots.insert(window.label().to_string(), PathBuf::from(root));
        }
        None => {
            let _ = window.set_title("MDExplorer");
            roots.remove(window.label());
        }
    }
    Ok(())
}
