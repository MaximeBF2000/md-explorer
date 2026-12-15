//! Local dictation: capture the microphone, show live levels and transcribe with Parakeet.

pub mod commands;
mod engine;
mod model;
mod recorder;
mod resample;

pub use commands::DictationState;

/// Sample rate the speech model expects.
pub const MODEL_SAMPLE_RATE: u32 = 16_000;
