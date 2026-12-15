use ignore::WalkBuilder;
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use tauri::State;

/// Stop indexing past this many files, to keep huge folders responsive.
const MAX_INDEXED_FILES: usize = 200_000;

#[derive(Debug, Clone)]
pub struct IndexedFile {
    pub path: PathBuf,
    /// Path relative to the workspace root, with `/` separators.
    pub relative: String,
}

/// File lists per workspace root, built on first search and dropped when the folder changes.
#[derive(Default)]
pub struct SearchIndex {
    roots: Mutex<HashMap<PathBuf, Arc<Vec<IndexedFile>>>>,
}

impl SearchIndex {
    pub fn files(&self, root: &Path) -> Arc<Vec<IndexedFile>> {
        if let Some(files) = self.roots.lock().unwrap().get(root) {
            return files.clone();
        }
        let files = Arc::new(walk(root));
        self.roots
            .lock()
            .unwrap()
            .insert(root.to_path_buf(), files.clone());
        files
    }

    pub fn invalidate(&self, root: &Path) {
        self.roots.lock().unwrap().remove(root);
    }
}

/// Walks the workspace, honouring .gitignore and skipping hidden files.
fn walk(root: &Path) -> Vec<IndexedFile> {
    WalkBuilder::new(root)
        .hidden(true)
        .git_ignore(true)
        .git_global(true)
        .require_git(false)
        .filter_entry(|e| e.file_name() != "node_modules" && e.file_name() != "target")
        .build()
        .filter_map(|e| e.ok())
        .filter(|e| e.file_type().is_some_and(|t| t.is_file()))
        .take(MAX_INDEXED_FILES)
        .map(|e| {
            let path = e.into_path();
            let relative = path
                .strip_prefix(root)
                .unwrap_or(&path)
                .to_string_lossy()
                .replace('\\', "/");
            IndexedFile { path, relative }
        })
        .collect()
}

/// Every indexed file path in the workspace (used for link completion and quick lookups).
#[tauri::command]
pub async fn list_workspace_files(
    root: String,
    index: State<'_, SearchIndex>,
) -> Result<Vec<String>, String> {
    let files = index.files(Path::new(&root));
    Ok(files.iter().map(|f| f.relative.clone()).collect())
}
