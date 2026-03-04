import { Vector3 } from 'three'

const HELIX_R = 3.5
const HELIX_H = 16
const ROTATIONS = 4

export function helixPoint(i: number, amplitude: number, totalPoints: number): Vector3 {
  const t = i / totalPoints
  const angle = t * Math.PI * 2 * ROTATIONS
  const r = HELIX_R + amplitude * 1.2
  return new Vector3(
    Math.cos(angle) * r,
    t * HELIX_H - HELIX_H / 2,
    Math.sin(angle) * r
  )
}

// Non-allocating version for the frame loop — writes into pre-allocated array
export function helixPointInto(
  i: number,
  amplitude: number,
  totalPoints: number,
  out: Float32Array,
  offset: number
): void {
  const t = i / totalPoints
  const angle = t * Math.PI * 2 * ROTATIONS
  const r = HELIX_R + amplitude * 1.2
  out[offset] = Math.cos(angle) * r
  out[offset + 1] = t * HELIX_H - HELIX_H / 2
  out[offset + 2] = Math.sin(angle) * r
}

export { HELIX_R, HELIX_H, ROTATIONS }
