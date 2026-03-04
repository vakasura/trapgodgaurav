function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

export function colorRampInto(t: number, out: Float32Array, offset: number, brightness: number): void {
  t = Math.max(0, Math.min(1, t))
  let r: number, g: number, b: number

  if (t < 0.25) {
    const f = t / 0.25
    r = lerp(0.15, 0.05, f); g = lerp(0.0, 0.05, f); b = lerp(0.3, 0.4, f)
  } else if (t < 0.55) {
    const f = (t - 0.25) / 0.3
    r = lerp(0.05, 0.0, f); g = lerp(0.05, 0.9, f); b = lerp(0.4, 0.9, f)
  } else if (t < 0.80) {
    const f = (t - 0.55) / 0.25
    r = lerp(0.0, 0.9, f); g = lerp(0.9, 0.1, f); b = lerp(0.9, 0.9, f)
  } else {
    const f = (t - 0.80) / 0.2
    r = lerp(0.9, 1.0, f); g = lerp(0.1, 1.0, f); b = lerp(0.9, 1.0, f)
  }

  out[offset] = r * brightness
  out[offset + 1] = g * brightness
  out[offset + 2] = b * brightness
}
