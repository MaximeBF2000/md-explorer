//! The macOS menu bar. Custom items are forwarded to the focused window as `menu` events.

use tauri::menu::{Menu, MenuItem, PredefinedMenuItem, Submenu};
use tauri::{AppHandle, Emitter, Manager, Wry};

/// (id, label, accelerator) for each custom item, grouped by menu.
const FILE_ITEMS: &[(&str, &str, &str)] = &[
    ("new-note", "New Note", "CmdOrCtrl+N"),
    ("new-folder", "New Folder", "CmdOrCtrl+Shift+Alt+N"),
    ("new-window", "New Window", "CmdOrCtrl+Shift+N"),
    ("open-folder", "Open Folder…", "CmdOrCtrl+O"),
    ("save", "Save", "CmdOrCtrl+S"),
    ("close-tab", "Close Tab", "CmdOrCtrl+W"),
];

const VIEW_ITEMS: &[(&str, &str, &str)] = &[
    ("search-workspace", "Search Workspace…", "CmdOrCtrl+K"),
    ("find-in-file", "Find in File…", "CmdOrCtrl+F"),
    ("toggle-raw", "Toggle Raw Markdown", "CmdOrCtrl+E"),
    ("toggle-sidebar", "Toggle Sidebar", "CmdOrCtrl+\\"),
    ("toggle-theme", "Toggle Dark Mode", "CmdOrCtrl+L"),
    ("zoom-in", "Zoom In", "CmdOrCtrl+="),
    ("zoom-out", "Zoom Out", "CmdOrCtrl+-"),
    ("zoom-reset", "Actual Size", "CmdOrCtrl+0"),
];

const GO_ITEMS: &[(&str, &str, &str)] = &[
    ("next-tab", "Next Tab", "CmdOrCtrl+Alt+Right"),
    ("previous-tab", "Previous Tab", "CmdOrCtrl+Alt+Left"),
    ("reveal-active", "Reveal Active File in Sidebar", "CmdOrCtrl+Shift+E"),
    ("dictate", "Start / Stop Dictation", "CmdOrCtrl+D"),
];

pub fn build(app: &AppHandle) -> tauri::Result<Menu<Wry>> {
    let items = |list: &[(&str, &str, &str)]| -> tauri::Result<Vec<MenuItem<Wry>>> {
        list.iter()
            .map(|(id, label, accel)| MenuItem::with_id(app, *id, *label, true, Some(*accel)))
            .collect()
    };
    let file = items(FILE_ITEMS)?;
    let view = items(VIEW_ITEMS)?;
    let go = items(GO_ITEMS)?;
    let settings = MenuItem::with_id(app, "settings", "Settings…", true, Some("CmdOrCtrl+,"))?;
    let install_cli = MenuItem::with_id(app, "install-shell", "Install Shell Command & Finder Action…", true, None::<&str>)?;
    let sep = || PredefinedMenuItem::separator(app);

    let app_menu = Submenu::with_items(
        app,
        "MDExplorer",
        true,
        &[
            &PredefinedMenuItem::about(app, Some("About MDExplorer"), None)?,
            &sep()?,
            &settings,
            &install_cli,
            &sep()?,
            &PredefinedMenuItem::hide(app, None)?,
            &PredefinedMenuItem::hide_others(app, None)?,
            &PredefinedMenuItem::show_all(app, None)?,
            &sep()?,
            &PredefinedMenuItem::quit(app, None)?,
        ],
    )?;
    let file_menu = Submenu::with_items(
        app,
        "File",
        true,
        &[&file[0], &file[1], &file[2], &sep()?, &file[3], &sep()?, &file[4], &file[5]],
    )?;
    let edit_menu = Submenu::with_items(
        app,
        "Edit",
        true,
        &[
            &PredefinedMenuItem::undo(app, None)?,
            &PredefinedMenuItem::redo(app, None)?,
            &sep()?,
            &PredefinedMenuItem::cut(app, None)?,
            &PredefinedMenuItem::copy(app, None)?,
            &PredefinedMenuItem::paste(app, None)?,
            &PredefinedMenuItem::select_all(app, None)?,
        ],
    )?;
    let view_menu = Submenu::with_items(
        app,
        "View",
        true,
        &[
            &view[0], &view[1], &sep()?, &view[2], &view[3], &view[4], &sep()?, &view[5], &view[6],
            &view[7], &sep()?, &PredefinedMenuItem::fullscreen(app, None)?,
        ],
    )?;
    let go_menu = Submenu::with_items(app, "Go", true, &[&go[0], &go[1], &sep()?, &go[2], &sep()?, &go[3]])?;
    let window_menu = Submenu::with_items(
        app,
        "Window",
        true,
        &[
            &PredefinedMenuItem::minimize(app, None)?,
            &PredefinedMenuItem::maximize(app, None)?,
            &sep()?,
            &PredefinedMenuItem::close_window(app, Some("Close Window"))?,
        ],
    )?;
    Menu::with_items(app, &[&app_menu, &file_menu, &edit_menu, &view_menu, &go_menu, &window_menu])
}

/// Sends a menu choice to the focused window, or handles it here when no window is open.
pub fn handle(app: &AppHandle, id: &str) {
    let windows = app.webview_windows();
    let focused = windows
        .values()
        .find(|w| w.is_focused().unwrap_or(false))
        .or_else(|| {
            let label = app.state::<crate::windows::WindowRegistry>().last_focused()?;
            windows.get(&label)
        })
        .or_else(|| windows.values().next())
        .cloned();
    match focused {
        Some(window) => {
            let _ = window.emit("menu", id);
        }
        None if id == "new-window" || id == "open-folder" => {
            crate::windows::open_empty(app, false);
        }
        None => {}
    }
}
