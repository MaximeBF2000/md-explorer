use super::FileEntry;
use crate::error::{AppError, AppResult};
use std::path::{Path, PathBuf};

/// Files larger than this are not loaded as text.
const MAX_TEXT_BYTES: u64 = 25 * 1024 * 1024;

/// Lists a directory: folders first, then files, each sorted naturally by name.
#[tauri::command]
pub fn list_dir(path: String, show_hidden: bool) -> AppResult<Vec<FileEntry>> {
    let mut entries: Vec<FileEntry> = std::fs::read_dir(&path)?
        .filter_map(|e| e.ok())
        .filter(|e| show_hidden || !e.file_name().to_string_lossy().starts_with('.'))
        .filter_map(|e| FileEntry::from_path(&e.path()).ok())
        .collect();
    entries.sort_by(|a, b| {
        b.is_dir
            .cmp(&a.is_dir)
            .then_with(|| natural_cmp(&a.name.to_lowercase(), &b.name.to_lowercase()))
    });
    Ok(entries)
}

#[tauri::command]
pub fn stat_path(path: String) -> AppResult<FileEntry> {
    Ok(FileEntry::from_path(Path::new(&path))?)
}

#[tauri::command]
pub fn read_text_file(path: String) -> AppResult<String> {
    let metadata = std::fs::metadata(&path)?;
    if metadata.len() > MAX_TEXT_BYTES {
        return Err(AppError::msg("This file is too large to open as text."));
    }
    let bytes = std::fs::read(&path)?;
    Ok(String::from_utf8_lossy(&bytes).into_owned())
}

/// Writes a text file atomically: a temporary sibling is written then renamed over it.
#[tauri::command]
pub fn write_text_file(path: String, contents: String) -> AppResult<()> {
    let target = PathBuf::from(&path);
    let tmp = target.with_file_name(format!(
        ".{}.mdx-tmp",
        target.file_name().unwrap_or_default().to_string_lossy()
    ));
    std::fs::write(&tmp, contents.as_bytes())?;
    if let Err(e) = std::fs::rename(&tmp, &target) {
        let _ = std::fs::remove_file(&tmp);
        return Err(e.into());
    }
    Ok(())
}

/// Writes raw bytes (used for pasted or dropped images).
#[tauri::command]
pub fn write_binary_file(path: String, contents: Vec<u8>) -> AppResult<()> {
    if let Some(parent) = Path::new(&path).parent() {
        std::fs::create_dir_all(parent)?;
    }
    std::fs::write(&path, contents)?;
    Ok(())
}

/// Creates a new empty file, picking a free name if `path` is taken. Returns the path used.
#[tauri::command]
pub fn create_file(path: String, contents: Option<String>) -> AppResult<String> {
    let target = unique_path(Path::new(&path));
    if let Some(parent) = target.parent() {
        std::fs::create_dir_all(parent)?;
    }
    std::fs::write(&target, contents.unwrap_or_default())?;
    Ok(target.to_string_lossy().into_owned())
}

#[tauri::command]
pub fn create_dir(path: String) -> AppResult<String> {
    let target = unique_path(Path::new(&path));
    std::fs::create_dir_all(&target)?;
    Ok(target.to_string_lossy().into_owned())
}

/// Renames or moves a file or folder. Refuses to overwrite an existing item.
#[tauri::command]
pub fn rename_path(from: String, to: String) -> AppResult<String> {
    let destination = PathBuf::from(&to);
    if destination.exists() && !same_file_ignoring_case(&from, &to) {
        return Err(AppError::msg(format!(
            "\"{}\" already exists.",
            destination.file_name().unwrap_or_default().to_string_lossy()
        )));
    }
    if Path::new(&to).starts_with(&from) && from != to {
        return Err(AppError::msg("A folder cannot be moved into itself."));
    }
    std::fs::rename(&from, &destination)?;
    Ok(destination.to_string_lossy().into_owned())
}

/// Copies a file next to itself ("name copy.ext").
#[tauri::command]
pub fn duplicate_path(path: String) -> AppResult<String> {
    let source = PathBuf::from(&path);
    let stem = source.file_stem().unwrap_or_default().to_string_lossy();
    let name = match source.extension() {
        Some(ext) => format!("{stem} copy.{}", ext.to_string_lossy()),
        None => format!("{stem} copy"),
    };
    let target = unique_path(&source.with_file_name(name));
    if source.is_dir() {
        copy_dir(&source, &target)?;
    } else {
        std::fs::copy(&source, &target)?;
    }
    Ok(target.to_string_lossy().into_owned())
}

/// Moves items to the macOS Trash, so deletions can be undone from Finder.
#[tauri::command]
pub fn trash_paths(paths: Vec<String>) -> AppResult<()> {
    trash::delete_all(&paths).map_err(|e| AppError::msg(e.to_string()))
}

#[tauri::command]
pub fn path_exists(path: String) -> bool {
    Path::new(&path).exists()
}

/// Returns `path`, or "path 2", "path 3"… if it already exists.
pub fn unique_path(path: &Path) -> PathBuf {
    if !path.exists() {
        return path.to_path_buf();
    }
    let stem = path.file_stem().unwrap_or_default().to_string_lossy().into_owned();
    let ext = path.extension().map(|e| e.to_string_lossy().into_owned());
    (2..)
        .map(|n| {
            let name = match &ext {
                Some(ext) => format!("{stem} {n}.{ext}"),
                None => format!("{stem} {n}"),
            };
            path.with_file_name(name)
        })
        .find(|candidate| !candidate.exists())
        .expect("an unused name always exists")
}

fn same_file_ignoring_case(a: &str, b: &str) -> bool {
    a.to_lowercase() == b.to_lowercase()
}

fn copy_dir(from: &Path, to: &Path) -> std::io::Result<()> {
    std::fs::create_dir_all(to)?;
    for entry in std::fs::read_dir(from)? {
        let entry = entry?;
        let target = to.join(entry.file_name());
        if entry.file_type()?.is_dir() {
            copy_dir(&entry.path(), &target)?;
        } else {
            std::fs::copy(entry.path(), target)?;
        }
    }
    Ok(())
}

/// Compares names so that "note 2" sorts before "note 10".
fn natural_cmp(a: &str, b: &str) -> std::cmp::Ordering {
    let (mut a, mut b) = (a.chars().peekable(), b.chars().peekable());
    loop {
        match (a.peek(), b.peek()) {
            (None, None) => return std::cmp::Ordering::Equal,
            (None, _) => return std::cmp::Ordering::Less,
            (_, None) => return std::cmp::Ordering::Greater,
            (Some(x), Some(y)) if x.is_ascii_digit() && y.is_ascii_digit() => {
                let na = take_number(&mut a);
                let nb = take_number(&mut b);
                if na != nb {
                    return na.cmp(&nb);
                }
            }
            (Some(x), Some(y)) => {
                if x != y {
                    return x.cmp(y);
                }
                a.next();
                b.next();
            }
        }
    }
}

fn take_number(chars: &mut std::iter::Peekable<std::str::Chars>) -> u128 {
    let mut n: u128 = 0;
    while let Some(c) = chars.peek().copied().filter(|c| c.is_ascii_digit()) {
        n = n.saturating_mul(10).saturating_add(c as u128 - '0' as u128);
        chars.next();
    }
    n
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn natural_order_sorts_numbers_by_value() {
        let mut names = vec!["note 10", "note 2", "note 1", "alpha"];
        names.sort_by(|a, b| natural_cmp(a, b));
        assert_eq!(names, vec!["alpha", "note 1", "note 2", "note 10"]);
    }
}
