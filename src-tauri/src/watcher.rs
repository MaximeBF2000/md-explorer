//! Watches each window's workspace folder and tells that window which paths changed.

use crate::error::{AppError, AppResult};
use crate::search::SearchIndex;
use notify::{RecommendedWatcher, RecursiveMode, Watcher};
use serde::Serialize;
use std::collections::{BTreeSet, HashMap};
use std::path::PathBuf;
use std::sync::mpsc;
use std::sync::Mutex;
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager, State, WebviewWindow};

/// Changes arriving within this window are reported together.
const DEBOUNCE: Duration = Duration::from_millis(150);
const MAX_PATHS_PER_EVENT: usize = 500;

#[derive(Default)]
pub struct WatcherRegistry {
    watchers: Mutex<HashMap<String, RecommendedWatcher>>,
}

impl WatcherRegistry {
    pub fn stop(&self, window_label: &str) {
        self.watchers.lock().unwrap().remove(window_label);
    }
}

#[derive(Clone, Serialize)]
struct FsChange {
    paths: Vec<String>,
    /// True when more paths changed than are listed: the window should refresh everything.
    overflow: bool,
}

#[tauri::command]
pub fn watch_workspace(
    window: WebviewWindow,
    root: String,
    registry: State<'_, WatcherRegistry>,
) -> AppResult<()> {
    let label = window.label().to_string();
    let (tx, rx) = mpsc::channel::<notify::Result<notify::Event>>();
    let mut watcher = notify::recommended_watcher(tx).map_err(|e| AppError::msg(e.to_string()))?;
    watcher
        .watch(&PathBuf::from(&root), RecursiveMode::Recursive)
        .map_err(|e| AppError::msg(e.to_string()))?;

    spawn_forwarder(window.app_handle().clone(), label.clone(), PathBuf::from(&root), rx);
    registry.watchers.lock().unwrap().insert(label, watcher);
    Ok(())
}

/// Collects raw events, debounces them and emits one `fs-change` event per burst.
fn spawn_forwarder(
    app: AppHandle,
    label: String,
    root: PathBuf,
    rx: mpsc::Receiver<notify::Result<notify::Event>>,
) {
    std::thread::spawn(move || {
        // The loop ends when the watcher (and so the sender) is dropped.
        while let Ok(first) = rx.recv() {
            let mut changed = BTreeSet::new();
            collect(&mut changed, first);
            while let Ok(next) = rx.recv_timeout(DEBOUNCE) {
                collect(&mut changed, next);
            }
            if changed.is_empty() {
                continue;
            }
            app.state::<SearchIndex>().invalidate(&root);
            let overflow = changed.len() > MAX_PATHS_PER_EVENT;
            let paths = changed.into_iter().take(MAX_PATHS_PER_EVENT).collect();
            let _ = app.emit_to(label.as_str(), "fs-change", FsChange { paths, overflow });
        }
    });
}

fn collect(changed: &mut BTreeSet<String>, event: notify::Result<notify::Event>) {
    let Ok(event) = event else { return };
    if matches!(event.kind, notify::EventKind::Access(_)) {
        return;
    }
    for path in event.paths {
        let text = path.to_string_lossy();
        if text.contains("/.git/") || text.ends_with(".mdx-tmp") {
            continue;
        }
        changed.insert(text.into_owned());
    }
}
