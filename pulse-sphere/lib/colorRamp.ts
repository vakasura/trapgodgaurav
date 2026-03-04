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

// Iridescent version with hue shift
export function colorRampIridescent(t: number, hueShift: number, out: Float32Array, offset: number, brightness: number): void {
  t = Math.max(0, Math.min(1, t))

  // Base color from ramp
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

  // Apply hue rotation
  const cosH = Math.cos(hueShift)
  const sinH = Math.sin(hueShift)
  const rr = r * (0.299 + 0.701 * cosH + 0.168 * sinH)
    + g * (0.587 - 0.587 * cosH + 0.330 * sinH)
    + b * (0.114 - 0.114 * cosH - 0.497 * sinH)
  const gg = r * (0.299 - 0.299 * cosH - 0.328 * sinH)
    + g * (0.587 + 0.413 * cosH + 0.035 * sinH)
    + b * (0.114 - 0.114 * cosH + 0.292 * sinH)
  const bb = r * (0.299 - 0.300 * cosH + 1.250 * sinH)
    + g * (0.587 - 0.588 * cosH - 1.050 * sinH)
    + b * (0.114 + 0.886 * cosH - 0.203 * sinH)

  out[offset] = Math.max(0, rr) * brightness
  out[offset + 1] = Math.max(0, gg) * brightness
  out[offset + 2] = Math.max(0, bb) * brightness
}
