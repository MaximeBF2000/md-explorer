/// Converts mono audio to `target` Hz. Downsampling averages each output's source window,
/// which doubles as a simple anti-aliasing filter.
pub fn resample(samples: &[f32], from: u32, target: u32) -> Vec<f32> {
    if from == target || samples.is_empty() {
        return samples.to_vec();
    }
    let ratio = from as f64 / target as f64;
    let out_len = (samples.len() as f64 / ratio).floor() as usize;
    let mut out = Vec::with_capacity(out_len);
    for i in 0..out_len {
        let start = i as f64 * ratio;
        if ratio > 1.0 {
            let (a, b) = (start as usize, ((start + ratio) as usize).min(samples.len()));
            let window = &samples[a..b.max(a + 1).min(samples.len())];
            out.push(window.iter().sum::<f32>() / window.len() as f32);
        } else {
            let index = start as usize;
            let frac = (start - index as f64) as f32;
            let next = samples.get(index + 1).copied().unwrap_or(samples[index]);
            out.push(samples[index] * (1.0 - frac) + next * frac);
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::resample;

    #[test]
    fn downsamples_by_the_rate_ratio() {
        let input = vec![0.5f32; 48_000];
        let output = resample(&input, 48_000, 16_000);
        assert_eq!(output.len(), 16_000);
        assert!((output[100] - 0.5).abs() < 1e-6);
    }
}
