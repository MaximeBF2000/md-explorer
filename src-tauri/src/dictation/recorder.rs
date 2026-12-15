//! Microphone capture on a dedicated thread (audio streams cannot move between threads).

use crate::error::{AppError, AppResult};
use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
use cpal::{SampleFormat, Stream, StreamConfig};
use std::sync::mpsc;
use std::sync::{Arc, Mutex};
use std::thread::JoinHandle;
use std::time::Duration;

/// How often the level meter (and the stop check) runs.
pub const TICK: Duration = Duration::from_millis(33);

/// Audio captured so far, shared between the audio callback and the recording thread.
#[derive(Clone)]
pub struct SharedBuffer {
    pub samples: Arc<Mutex<Vec<f32>>>,
    pub sample_rate: u32,
}

pub struct Captured {
    pub samples: Vec<f32>,
    pub sample_rate: u32,
}

/// Called on each tick with the buffer; used for live levels and partial transcripts.
pub type TickHandler = Box<dyn FnMut(&SharedBuffer) + Send>;

pub struct Recording {
    stop: mpsc::Sender<()>,
    thread: JoinHandle<Captured>,
}

impl Recording {
    /// Opens the default microphone and starts capturing. Fails if no input is available
    /// or access was refused.
    pub fn start(mut on_tick: TickHandler) -> AppResult<Self> {
        let (stop, stop_rx) = mpsc::channel::<()>();
        let (ready_tx, ready_rx) = mpsc::channel::<AppResult<()>>();

        let thread = std::thread::Builder::new()
            .name("microphone".into())
            .spawn(move || {
                let (stream, buffer) = match open_stream() {
                    Ok(opened) => {
                        let _ = ready_tx.send(Ok(()));
                        opened
                    }
                    Err(e) => {
                        let _ = ready_tx.send(Err(e));
                        return Captured { samples: Vec::new(), sample_rate: 16_000 };
                    }
                };
                loop {
                    match stop_rx.recv_timeout(TICK) {
                        Err(mpsc::RecvTimeoutError::Timeout) => on_tick(&buffer),
                        _ => break,
                    }
                }
                drop(stream);
                let samples = std::mem::take(&mut *buffer.samples.lock().unwrap());
                Captured { samples, sample_rate: buffer.sample_rate }
            })
            .map_err(|e| AppError::msg(e.to_string()))?;

        match ready_rx.recv() {
            Ok(Ok(())) => Ok(Recording { stop, thread }),
            Ok(Err(e)) => Err(e),
            Err(_) => Err(AppError::msg("The microphone thread stopped unexpectedly.")),
        }
    }

    /// Stops capturing and returns everything recorded.
    pub fn finish(self) -> Captured {
        let _ = self.stop.send(());
        self.thread.join().unwrap_or(Captured { samples: Vec::new(), sample_rate: 16_000 })
    }
}

fn open_stream() -> AppResult<(Stream, SharedBuffer)> {
    let host = cpal::default_host();
    let device = host
        .default_input_device()
        .ok_or_else(|| AppError::msg("No microphone found."))?;
    let supported = device
        .default_input_config()
        .map_err(|e| AppError::msg(format!("Microphone unavailable: {e}")))?;
    let format = supported.sample_format();
    let config: StreamConfig = supported.into();
    let channels = config.channels as usize;
    let buffer = SharedBuffer {
        samples: Arc::new(Mutex::new(Vec::with_capacity(config.sample_rate.0 as usize * 60))),
        sample_rate: config.sample_rate.0,
    };

    let sink = buffer.samples.clone();
    let on_error = |e| log::error!("microphone stream error: {e}");
    let stream = match format {
        SampleFormat::F32 => device.build_input_stream(
            &config,
            move |data: &[f32], _| push_mono(&sink, data, channels, |s| s),
            on_error,
            None,
        ),
        SampleFormat::I16 => device.build_input_stream(
            &config,
            move |data: &[i16], _| push_mono(&sink, data, channels, |s| s as f32 / 32768.0),
            on_error,
            None,
        ),
        SampleFormat::U16 => device.build_input_stream(
            &config,
            move |data: &[u16], _| {
                push_mono(&sink, data, channels, |s| (s as f32 - 32768.0) / 32768.0)
            },
            on_error,
            None,
        ),
        other => return Err(AppError::msg(format!("Unsupported microphone format {other:?}"))),
    }
    .map_err(|e| AppError::msg(format!("Could not open the microphone: {e}")))?;

    stream
        .play()
        .map_err(|e| AppError::msg(format!("Could not start the microphone: {e}")))?;
    Ok((stream, buffer))
}

/// Mixes interleaved frames down to mono and appends them.
fn push_mono<T: Copy>(sink: &Mutex<Vec<f32>>, data: &[T], channels: usize, convert: impl Fn(T) -> f32) {
    let mut samples = sink.lock().unwrap();
    for frame in data.chunks(channels.max(1)) {
        let sum: f32 = frame.iter().map(|&s| convert(s)).sum();
        samples.push(sum / frame.len() as f32);
    }
}
