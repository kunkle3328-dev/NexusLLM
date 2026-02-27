export function hasVoiceActivity(samples: Float32Array): boolean {
  let e = 0;
  for (let i = 0; i < samples.length; i++) e += samples[i] * samples[i];
  return Math.sqrt(e / samples.length) > 0.015;
}
