//! Local AI through Ollama: list models and stream chat completions to the editor.

use crate::error::{AppError, AppResult};
use futures_util::StreamExt;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use tauri::ipc::Channel;
use tauri::State;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChatMessage {
    pub role: String,
    pub content: String,
}

/// What the frontend receives while a completion streams.
#[derive(Clone, Serialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum AiEvent {
    Delta { text: String },
    Done,
    Error { message: String },
}

/// Cancellation flags for running generations, by request id.
#[derive(Default)]
pub struct AiRequests {
    running: Mutex<HashMap<String, Arc<AtomicBool>>>,
}

#[derive(Deserialize)]
struct TagsResponse {
    models: Vec<TagModel>,
}

#[derive(Deserialize)]
struct TagModel {
    name: String,
}

#[derive(Deserialize)]
struct ChatChunk {
    message: Option<ChunkMessage>,
    done: Option<bool>,
    error: Option<String>,
}

#[derive(Deserialize)]
struct ChunkMessage {
    content: Option<String>,
}

fn client() -> reqwest::Client {
    reqwest::Client::builder()
        .connect_timeout(std::time::Duration::from_secs(4))
        .build()
        .expect("HTTP client")
}

/// Names of the models installed in Ollama.
#[tauri::command]
pub async fn ai_list_models(base_url: String) -> AppResult<Vec<String>> {
    let url = format!("{}/api/tags", base_url.trim_end_matches('/'));
    let response = client()
        .get(url)
        .send()
        .await
        .map_err(|_| AppError::msg("Ollama is not reachable. Is it running?"))?;
    let tags: TagsResponse = response.error_for_status()?.json().await?;
    Ok(tags.models.into_iter().map(|m| m.name).collect())
}

/// Streams a chat completion. Ends with `Done`, or `Error`; stopped early by `ai_cancel`.
#[tauri::command]
pub async fn ai_chat(
    base_url: String,
    model: String,
    messages: Vec<ChatMessage>,
    request_id: String,
    on_event: Channel<AiEvent>,
    requests: State<'_, AiRequests>,
) -> AppResult<()> {
    let cancelled = Arc::new(AtomicBool::new(false));
    requests
        .running
        .lock()
        .unwrap()
        .insert(request_id.clone(), cancelled.clone());

    let result = stream_chat(&base_url, &model, messages, &cancelled, &on_event).await;
    requests.running.lock().unwrap().remove(&request_id);

    match result {
        Ok(()) => {
            let _ = on_event.send(AiEvent::Done);
        }
        Err(e) => {
            let _ = on_event.send(AiEvent::Error { message: e.to_string() });
        }
    }
    Ok(())
}

#[tauri::command]
pub fn ai_cancel(request_id: String, requests: State<'_, AiRequests>) {
    if let Some(flag) = requests.running.lock().unwrap().get(&request_id) {
        flag.store(true, Ordering::SeqCst);
    }
}

async fn stream_chat(
    base_url: &str,
    model: &str,
    messages: Vec<ChatMessage>,
    cancelled: &AtomicBool,
    on_event: &Channel<AiEvent>,
) -> AppResult<()> {
    let url = format!("{}/api/chat", base_url.trim_end_matches('/'));
    let body = serde_json::json!({
        "model": model,
        "messages": messages,
        "stream": true,
        // Reasoning models would otherwise stream their thinking first.
        "think": false,
        "keep_alive": "15m",
    });
    let response = client()
        .post(url)
        .json(&body)
        .send()
        .await
        .map_err(|_| AppError::msg("Ollama is not reachable. Is it running?"))?;
    if !response.status().is_success() {
        let status = response.status();
        let text = response.text().await.unwrap_or_default();
        return Err(AppError::msg(format!("Ollama error {status}: {}", extract_error(&text))));
    }

    let mut stream = response.bytes_stream();
    let mut pending = Vec::<u8>::new();
    while let Some(chunk) = stream.next().await {
        if cancelled.load(Ordering::SeqCst) {
            return Ok(());
        }
        pending.extend_from_slice(&chunk?);
        // Ollama sends one JSON object per line.
        while let Some(newline) = pending.iter().position(|&b| b == b'\n') {
            let line: Vec<u8> = pending.drain(..=newline).collect();
            if handle_line(&line, on_event)? {
                return Ok(());
            }
        }
    }
    if !pending.is_empty() {
        handle_line(&pending, on_event)?;
    }
    Ok(())
}

/// Forwards one NDJSON line. Returns true once the stream is finished.
fn handle_line(line: &[u8], on_event: &Channel<AiEvent>) -> AppResult<bool> {
    let line = String::from_utf8_lossy(line);
    let line = line.trim();
    if line.is_empty() {
        return Ok(false);
    }
    let chunk: ChatChunk =
        serde_json::from_str(line).map_err(|e| AppError::msg(format!("Bad response: {e}")))?;
    if let Some(error) = chunk.error {
        return Err(AppError::msg(error));
    }
    if let Some(text) = chunk.message.and_then(|m| m.content).filter(|t| !t.is_empty()) {
        let _ = on_event.send(AiEvent::Delta { text });
    }
    Ok(chunk.done.unwrap_or(false))
}

fn extract_error(text: &str) -> String {
    serde_json::from_str::<serde_json::Value>(text)
        .ok()
        .and_then(|v| v.get("error").and_then(|e| e.as_str()).map(str::to_string))
        .unwrap_or_else(|| text.to_string())
}
