use super::SearchIndex;
use nucleo_matcher::pattern::{CaseMatching, Normalization, Pattern};
use nucleo_matcher::{Config, Matcher, Utf32Str};
use serde::Serialize;
use std::path::Path;
use tauri::State;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FileMatch {
    pub path: String,
    pub relative: String,
    pub score: u32,
    /// Character indices in `relative` that matched, for highlighting.
    pub indices: Vec<u32>,
}

/// Fuzzy-matches file paths in the workspace, like VS Code's quick open.
#[tauri::command]
pub async fn search_files(
    root: String,
    query: String,
    limit: Option<usize>,
    index: State<'_, SearchIndex>,
) -> Result<Vec<FileMatch>, String> {
    let files = index.files(Path::new(&root));
    let limit = limit.unwrap_or(50);
    Ok(rank(&files, &query, limit))
}

fn rank(files: &[super::index::IndexedFile], query: &str, limit: usize) -> Vec<FileMatch> {
    let query = query.trim();
    if query.is_empty() {
        return Vec::new();
    }
    let mut matcher = Matcher::new(Config::DEFAULT.match_paths());
    let pattern = Pattern::parse(query, CaseMatching::Smart, Normalization::Smart);
    let mut buffer = Vec::new();
    let mut matches: Vec<FileMatch> = files
        .iter()
        .filter_map(|file| {
            let haystack = Utf32Str::new(&file.relative, &mut buffer);
            let mut indices = Vec::new();
            let score = pattern.indices(haystack, &mut matcher, &mut indices)?;
            indices.sort_unstable();
            indices.dedup();
            // Prefer hits in the file name over hits in parent folders.
            let name_start = file.relative.rfind('/').map(|i| i + 1).unwrap_or(0) as u32;
            let in_name = indices.iter().filter(|&&i| i >= name_start).count() as u32;
            Some(FileMatch {
                path: file.path.to_string_lossy().into_owned(),
                relative: file.relative.clone(),
                score: score + in_name * 4,
                indices,
            })
        })
        .collect();
    matches.sort_by(|a, b| {
        b.score
            .cmp(&a.score)
            .then_with(|| a.relative.len().cmp(&b.relative.len()))
    });
    matches.truncate(limit);
    matches
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::search::index::IndexedFile;
    use std::path::PathBuf;

    fn file(relative: &str) -> IndexedFile {
        IndexedFile { path: PathBuf::from(relative), relative: relative.to_string() }
    }

    #[test]
    fn ranks_file_name_hits_first() {
        let files = vec![file("notes/meetings/standup.md"), file("readme.md"), file("src/main.rs")];
        let results = rank(&files, "readme", 10);
        assert_eq!(results[0].relative, "readme.md");
    }

    #[test]
    fn matches_subsequences() {
        let files = vec![file("projects/second-brain/index.md")];
        assert_eq!(rank(&files, "sbidx", 10).len(), 1);
    }
}
