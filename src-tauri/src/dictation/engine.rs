//! The speech model runs on its own thread, which owns the loaded model.

use crate::error::{AppError, AppResult};
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc;
use std::sync::Arc;
use transcribe_cpp::{Model, RunOptions, Session};

/// Audio longer than this is transcribed in pieces of this length.
const CHUNK_SECONDS: usize = 30;

struct Job {
    model_path: PathBuf,
    pcm: Vec<f32>,
    reply: mpsc::Sender<AppResult<String>>,
}

pub struct Engine {
    jobs: mpsc::Sender<Job>,
    busy: Arc<AtomicBool>,
}

struct Loaded {
    path: PathBuf,
    // The model must outlive its session.
    _model: Model,
    session: Session,
}

impl Engine {
    pub fn spawn() -> Self {
        let (jobs, rx) = mpsc::channel::<Job>();
        let busy = Arc::new(AtomicBool::new(false));
        let worker_busy = busy.clone();
        std::thread::Builder::new()
            .name("speech-model".into())
            .spawn(move || worker(rx, worker_busy))
            .expect("speech thread");
        Engine { jobs, busy }
    }

    pub fn is_busy(&self) -> bool {
        self.busy.load(Ordering::SeqCst)
    }

    /// Queues a transcription; the returned receiver yields the text. Empty audio only loads the model.
    pub fn submit(&self, model_path: PathBuf, pcm: Vec<f32>) -> mpsc::Receiver<AppResult<String>> {
        let (reply, rx) = mpsc::channel();
        self.busy.store(true, Ordering::SeqCst);
        if self.jobs.send(Job { model_path, pcm, reply }).is_err() {
            self.busy.store(false, Ordering::SeqCst);
        }
        rx
    }
}

fn worker(rx: mpsc::Receiver<Job>, busy: Arc<AtomicBool>) {
    if let Err(e) = transcribe_cpp::init_backends_default() {
        log::error!("speech backends failed to initialise: {e}");
    }
    let mut loaded: Option<Loaded> = None;
    while let Ok(job) = rx.recv() {
        busy.store(true, Ordering::SeqCst);
        let result = run_job(&mut loaded, &job);
        busy.store(false, Ordering::SeqCst);
        let _ = job.reply.send(result);
    }
}

fn run_job(loaded: &mut Option<Loaded>, job: &Job) -> AppResult<String> {
    if loaded.as_ref().map_or(true, |l| l.path != job.model_path) {
        *loaded = None;
        let model = Model::load(&job.model_path)
            .map_err(|e| AppError::msg(format!("Could not load the speech model: {e}")))?;
        let session = model
            .session()
            .map_err(|e| AppError::msg(format!("Could not start the speech model: {e}")))?;
        *loaded = Some(Loaded { path: job.model_path.clone(), _model: model, session });
    }
    if job.pcm.len() < super::MODEL_SAMPLE_RATE as usize / 4 {
        return Ok(String::new());
    }
    let session = &mut loaded.as_mut().expect("model loaded above").session;
    let chunk_len = CHUNK_SECONDS * super::MODEL_SAMPLE_RATE as usize;
    let mut parts = Vec::new();
    for chunk in job.pcm.chunks(chunk_len) {
        if chunk.len() < super::MODEL_SAMPLE_RATE as usize / 4 {
            continue;
        }
        let transcript = session
            .run(chunk, &RunOptions::default())
            .map_err(|e| AppError::msg(format!("Transcription failed: {e}")))?;
        let text = transcript.text.trim().to_string();
        if !text.is_empty() {
            parts.push(text);
        }
    }
    Ok(parts.join(" "))
}
