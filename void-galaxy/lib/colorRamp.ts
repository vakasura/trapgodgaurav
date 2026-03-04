function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

// Galaxy colors: deep indigo at rest -> electric cyan -> white on peaks
export function galaxyColor(energy: number, out: Float32Array, offset: number): void {
  energy = Math.max(0, Math.min(1, energy))
  let r: number, g: number, b: number

  if (energy < 0.3) {
    const f = energy / 0.3
    // Deep indigo to blue
    r = lerp(0.05, 0.05, f)
    g = lerp(0.0, 0.05, f)
    b = lerp(0.15, 0.35, f)
  } else if (energy < 0.6) {
    const f = (energy - 0.3) / 0.3
    // Blue to electric cyan
    r = lerp(0.05, 0.0, f)
    g = lerp(0.05, 0.8, f)
    b = lerp(0.35, 0.9, f)
  } else {
    const f = (energy - 0.6) / 0.4
    // Cyan to white
    r = lerp(0.0, 1.0, f)
    g = lerp(0.8, 1.0, f)
    b = lerp(0.9, 1.0, f)
  }

  out[offset] = r
  out[offset + 1] = g
  out[offset + 2] = b
}
