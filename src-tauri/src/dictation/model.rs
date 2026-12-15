//! Finding the Parakeet model on disk, or downloading it once.

use crate::error::{AppError, AppResult};
use futures_util::StreamExt;
use serde::Serialize;
use std::io::Write;
use std::path::{Path, PathBuf};
use tauri::ipc::Channel;

pub const MODEL_FILE: &str = "parakeet-ultra-Q8_0.gguf";
const MODEL_URL: &str =
    "https://huggingface.co/handy-computer/parakeet-ultra-gguf/resolve/main/parakeet-ultra-Q8_0.gguf";

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DownloadProgress {
    pub downloaded: u64,
    pub total: Option<u64>,
}

/// Where the model is looked for, in order: a path chosen in Settings, the app's own copy,
/// the Hugging Face cache, then Handy's model folder (which shares the same format).
pub fn locate(custom: Option<&str>, app_models_dir: &Path) -> Option<PathBuf> {
    if let Some(custom) = custom.filter(|c| !c.trim().is_empty()) {
        let path = PathBuf::from(custom);
        return path.is_file().then_some(path);
    }
    let own = app_models_dir.join(MODEL_FILE);
    if own.is_file() {
        return Some(own);
    }
    let home = dirs::home_dir()?;
    let hf = home.join(".cache/huggingface/hub/models--handy-computer--parakeet-ultra-gguf/snapshots");
    if let Some(found) = newest_gguf(&hf, 2) {
        return Some(found);
    }
    let handy = home.join("Library/Application Support/com.pais.handy");
    newest_gguf(&handy, 4).filter(|p| p.to_string_lossy().to_lowercase().contains("parakeet"))
}

/// The most recently modified `.gguf` file under `dir`, searching `depth` levels down.
fn newest_gguf(dir: &Path, depth: usize) -> Option<PathBuf> {
    let mut best: Option<(std::time::SystemTime, PathBuf)> = None;
    visit(dir, depth, &mut |path| {
        let is_model = path.extension().is_some_and(|e| e == "gguf")
            && path.to_string_lossy().to_lowercase().contains("ultra");
        if !is_model {
            return;
        }
        // Hugging Face snapshots are symlinks into blobs; follow them.
        if let Ok(modified) = std::fs::metadata(path).and_then(|m| m.modified()) {
            if best.as_ref().map_or(true, |(t, _)| modified > *t) {
                best = Some((modified, path.to_path_buf()));
            }
        }
    });
    best.map(|(_, p)| p)
}

fn visit(dir: &Path, depth: usize, f: &mut dyn FnMut(&Path)) {
    let Ok(entries) = std::fs::read_dir(dir) else { return };
    for entry in entries.flatten() {
        let path = entry.path();
        if path.is_dir() {
            if depth > 0 {
                visit(&path, depth - 1, f);
            }
        } else {
            f(&path);
        }
    }
}

/// Downloads the model into the app's models folder, reporting progress.
pub async fn download(models_dir: &Path, on_progress: &Channel<DownloadProgress>) -> AppResult<PathBuf> {
    std::fs::create_dir_all(models_dir)?;
    let target = models_dir.join(MODEL_FILE);
    let partial = models_dir.join(format!("{MODEL_FILE}.part"));

    let response = reqwest::get(MODEL_URL).await?.error_for_status()?;
    let total = response.content_length();
    let mut file = std::fs::File::create(&partial)?;
    let mut downloaded = 0u64;
    let mut last_report = 0u64;
    let mut stream = response.bytes_stream();
    while let Some(chunk) = stream.next().await {
        let chunk = chunk.map_err(|e| AppError::msg(format!("Download failed: {e}")))?;
        file.write_all(&chunk)?;
        downloaded += chunk.len() as u64;
        if downloaded - last_report > 2 * 1024 * 1024 {
            last_report = downloaded;
            let _ = on_progress.send(DownloadProgress { downloaded, total });
        }
    }
    file.flush()?;
    std::fs::rename(&partial, &target)?;
    let _ = on_progress.send(DownloadProgress { downloaded, total });
    Ok(target)
}
