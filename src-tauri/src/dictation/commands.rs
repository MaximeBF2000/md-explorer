use super::engine::Engine;
use super::model::{self, DownloadProgress};
use super::recorder::{Recording, SharedBuffer, TICK};
use super::resample::resample;
use super::MODEL_SAMPLE_RATE;
use crate::error::{AppError, AppResult};
use serde::Serialize;
use std::path::PathBuf;
use std::sync::Mutex;
use std::time::{Duration, Instant};
use tauri::ipc::Channel;
use tauri::{AppHandle, Emitter, Manager, State, WebviewWindow};

/// Live transcripts are refreshed this often while speaking.
const PARTIAL_EVERY: Duration = Duration::from_millis(1200);
/// Past this length, live transcripts stop (the final one still covers everything).
const PARTIAL_MAX_SECONDS: usize = 45;
const LEVEL_BANDS: usize = 24;

pub struct DictationState {
    engine: std::sync::Arc<Engine>,
    recording: Mutex<Option<Recording>>,
}

impl Default for DictationState {
    fn default() -> Self {
        DictationState { engine: std::sync::Arc::new(Engine::spawn()), recording: Mutex::new(None) }
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DictationStatus {
    model_path: Option<String>,
    recording: bool,
}

#[derive(Clone, Serialize)]
struct LevelEvent {
    /// Overall loudness, 0..1.
    level: f32,
    /// Loudness of consecutive slices of the latest audio, 0..1, for the waveform.
    bands: Vec<f32>,
}

fn models_dir(app: &AppHandle) -> PathBuf {
    app.path()
        .app_data_dir()
        .unwrap_or_else(|_| std::env::temp_dir())
        .join("models")
}

fn require_model(app: &AppHandle, custom: Option<&str>) -> AppResult<PathBuf> {
    model::locate(custom, &models_dir(app)).ok_or_else(|| {
        AppError::msg("No speech model found. Download Parakeet Ultra in Settings → Dictation.")
    })
}

#[tauri::command]
pub fn dictation_status(
    app: AppHandle,
    model_path: Option<String>,
    state: State<'_, DictationState>,
) -> DictationStatus {
    DictationStatus {
        model_path: model::locate(model_path.as_deref(), &models_dir(&app))
            .map(|p| p.to_string_lossy().into_owned()),
        recording: state.recording.lock().unwrap().is_some(),
    }
}

/// Loads the model in the background so the first transcription is fast.
#[tauri::command]
pub fn dictation_preload(app: AppHandle, model_path: Option<String>, state: State<'_, DictationState>) {
    if let Ok(path) = require_model(&app, model_path.as_deref()) {
        if !state.engine.is_busy() {
            let _ = state.engine.submit(path, Vec::new());
        }
    }
}

#[tauri::command]
pub fn dictation_start(
    window: WebviewWindow,
    model_path: Option<String>,
    state: State<'_, DictationState>,
) -> AppResult<()> {
    let app = window.app_handle().clone();
    let model = require_model(&app, model_path.as_deref())?;
    let mut slot = state.recording.lock().unwrap();
    if slot.is_some() {
        return Ok(());
    }
    if !state.engine.is_busy() {
        let _ = state.engine.submit(model.clone(), Vec::new());
    }

    let engine = state.engine.clone();
    let label = window.label().to_string();
    let mut last_partial = Instant::now();
    let mut partial_len = 0usize;
    let mut pending_partial: Option<std::sync::mpsc::Receiver<AppResult<String>>> = None;

    let on_tick = Box::new(move |buffer: &SharedBuffer| {
        let samples = buffer.samples.lock().unwrap();
        let window_len = (buffer.sample_rate as f32 * TICK.as_secs_f32()) as usize;
        let recent = &samples[samples.len().saturating_sub(window_len)..];
        let _ = app.emit_to(label.as_str(), "dictation-level", levels(recent));

        // Deliver a finished live transcript, then maybe start the next one.
        if let Some(rx) = &pending_partial {
            if let Ok(result) = rx.try_recv() {
                if let Ok(text) = result {
                    let _ = app.emit_to(label.as_str(), "dictation-partial", text);
                }
                pending_partial = None;
            }
        }
        let seconds = samples.len() / buffer.sample_rate.max(1) as usize;
        let grew = samples.len() > partial_len + buffer.sample_rate as usize / 2;
        if pending_partial.is_none()
            && grew
            && seconds <= PARTIAL_MAX_SECONDS
            && last_partial.elapsed() >= PARTIAL_EVERY
            && !engine.is_busy()
        {
            partial_len = samples.len();
            last_partial = Instant::now();
            let pcm = resample(&samples, buffer.sample_rate, MODEL_SAMPLE_RATE);
            drop(samples);
            pending_partial = Some(engine.submit(model.clone(), pcm));
        }
    });

    *slot = Some(Recording::start(on_tick)?);
    Ok(())
}

/// Stops recording and returns the transcript of everything said.
#[tauri::command]
pub async fn dictation_stop(
    app: AppHandle,
    model_path: Option<String>,
    state: State<'_, DictationState>,
) -> AppResult<String> {
    let recording = state.recording.lock().unwrap().take();
    let Some(recording) = recording else { return Ok(String::new()) };
    let model = require_model(&app, model_path.as_deref())?;
    let engine = state.engine.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let captured = recording.finish();
        let pcm = resample(&captured.samples, captured.sample_rate, MODEL_SAMPLE_RATE);
        engine
            .submit(model, pcm)
            .recv()
            .map_err(|_| AppError::msg("The speech model stopped unexpectedly."))?
    })
    .await
    .map_err(|e| AppError::msg(e.to_string()))?
}

#[tauri::command]
pub fn dictation_cancel(state: State<'_, DictationState>) {
    if let Some(recording) = state.recording.lock().unwrap().take() {
        std::thread::spawn(move || drop(recording.finish()));
    }
}

#[tauri::command]
pub async fn dictation_download_model(
    app: AppHandle,
    on_progress: Channel<DownloadProgress>,
) -> AppResult<String> {
    let path = model::download(&models_dir(&app), &on_progress).await?;
    Ok(path.to_string_lossy().into_owned())
}

/// Loudness of the latest audio, shaped for a pleasant meter (speech is quiet in raw RMS).
fn levels(recent: &[f32]) -> LevelEvent {
    let loudness = |slice: &[f32]| -> f32 {
        if slice.is_empty() {
            return 0.0;
        }
        let rms = (slice.iter().map(|s| s * s).sum::<f32>() / slice.len() as f32).sqrt();
        (rms * 9.0).sqrt().min(1.0)
    };
    let band_len = (recent.len() / LEVEL_BANDS).max(1);
    let bands = (0..LEVEL_BANDS)
        .map(|i| {
            let start = (i * band_len).min(recent.len());
            loudness(&recent[start..(start + band_len).min(recent.len())])
        })
        .collect();
    LevelEvent { level: loudness(recent), bands }
}
