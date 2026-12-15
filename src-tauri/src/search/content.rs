use super::SearchIndex;
use serde::Serialize;
use std::path::Path;
use std::sync::atomic::{AtomicU64, Ordering};
use tauri::State;

const MAX_FILE_BYTES: u64 = 2 * 1024 * 1024;
const MAX_MATCHES_PER_FILE: usize = 5;
const PREVIEW_CONTEXT: usize = 60;

/// Each new search bumps this; older searches notice and stop early.
static GENERATION: AtomicU64 = AtomicU64::new(0);

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LineMatch {
    pub line: usize,
    pub preview: String,
    /// Byte range of the match inside `preview`.
    pub start: usize,
    pub end: usize,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ContentMatch {
    pub path: String,
    pub relative: String,
    pub matches: Vec<LineMatch>,
}

/// Full-text search across the workspace's text files (smart case: lowercase ignores case).
#[tauri::command]
pub async fn search_content(
    root: String,
    query: String,
    limit: Option<usize>,
    index: State<'_, SearchIndex>,
) -> Result<Vec<ContentMatch>, String> {
    let generation = GENERATION.fetch_add(1, Ordering::SeqCst) + 1;
    let query = query.trim().to_string();
    if query.chars().count() < 2 {
        return Ok(Vec::new());
    }
    let files = index.files(Path::new(&root));
    let limit = limit.unwrap_or(40);
    tauri::async_runtime::spawn_blocking(move || {
        let ignore_case = !query.chars().any(|c| c.is_uppercase());
        let needle = if ignore_case { query.to_lowercase() } else { query.clone() };
        let mut results = Vec::new();
        for file in files.iter() {
            if GENERATION.load(Ordering::SeqCst) != generation || results.len() >= limit {
                break;
            }
            if !is_searchable(&file.path) {
                continue;
            }
            let Ok(text) = std::fs::read_to_string(&file.path) else { continue };
            let matches = find_in_text(&text, &needle, ignore_case);
            if !matches.is_empty() {
                results.push(ContentMatch {
                    path: file.path.to_string_lossy().into_owned(),
                    relative: file.relative.clone(),
                    matches,
                });
            }
        }
        results
    })
    .await
    .map_err(|e| e.to_string())
}

fn is_searchable(path: &Path) -> bool {
    std::fs::metadata(path).is_ok_and(|m| m.len() <= MAX_FILE_BYTES)
        && !matches!(
            path.extension().and_then(|e| e.to_str()).map(str::to_lowercase).as_deref(),
            Some(
                "png" | "jpg" | "jpeg" | "gif" | "webp" | "heic" | "ico" | "pdf" | "zip" | "gz"
                    | "mp3" | "mp4" | "mov" | "wav" | "m4a" | "woff" | "woff2" | "ttf" | "otf"
                    | "dylib" | "so" | "exe" | "bin" | "gguf" | "onnx" | "sqlite" | "db"
            )
        )
}

fn find_in_text(text: &str, needle: &str, ignore_case: bool) -> Vec<LineMatch> {
    let mut out = Vec::new();
    for (number, line) in text.lines().enumerate() {
        let haystack = if ignore_case { line.to_lowercase() } else { line.to_string() };
        // Lowercasing can change byte lengths for some scripts; skip those lines to stay safe.
        if haystack.len() != line.len() {
            continue;
        }
        if let Some(at) = haystack.find(needle) {
            out.push(preview(line, number + 1, at, at + needle.len()));
            if out.len() >= MAX_MATCHES_PER_FILE {
                break;
            }
        }
    }
    out
}

/// Cuts a long line down to the match with some context on each side.
fn preview(line: &str, number: usize, start: usize, end: usize) -> LineMatch {
    let from = floor_char(line, start.saturating_sub(PREVIEW_CONTEXT));
    let to = ceil_char(line, (end + PREVIEW_CONTEXT * 2).min(line.len()));
    let slice = &line[from..to];
    let trimmed = slice.trim_start();
    let shift = from + (slice.len() - trimmed.len());
    let prefix = if from > 0 { "…" } else { "" };
    LineMatch {
        line: number,
        preview: format!("{prefix}{}", trimmed.trim_end()),
        start: start - shift + prefix.len(),
        end: end - shift + prefix.len(),
    }
}

fn floor_char(s: &str, mut i: usize) -> usize {
    while i > 0 && !s.is_char_boundary(i) {
        i -= 1;
    }
    i
}

fn ceil_char(s: &str, mut i: usize) -> usize {
    while i < s.len() && !s.is_char_boundary(i) {
        i += 1;
    }
    i
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn finds_matches_with_line_numbers() {
        let text = "first line\nsecond Brain idea\nthird";
        let found = find_in_text(text, "brain", true);
        assert_eq!(found.len(), 1);
        assert_eq!(found[0].line, 2);
        assert_eq!(&found[0].preview[found[0].start..found[0].end], "Brain");
    }
}
