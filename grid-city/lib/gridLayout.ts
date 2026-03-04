const GRID_COLS = 16
const GRID_ROWS = 16
const GRID_SIZE = GRID_COLS * GRID_ROWS // 256
const SPACING = 2.0
const HALF_SPAN = (GRID_COLS - 1) * SPACING / 2

export interface ColumnLayout {
  x: number
  z: number
  freqBucket: number
}

// Pre-compute grid positions and frequency bucket assignments
export function createGridLayout(): ColumnLayout[] {
  const layout: ColumnLayout[] = []

  for (let row = 0; row < GRID_ROWS; row++) {
    for (let col = 0; col < GRID_COLS; col++) {
      const x = col * SPACING - HALF_SPAN
      const z = row * SPACING - HALF_SPAN

      // Map to frequency bucket using log scale
      // Center of grid = bass, edges = treble
      const distFromCenter = Math.sqrt(
        Math.pow((col - GRID_COLS / 2 + 0.5) / (GRID_COLS / 2), 2) +
        Math.pow((row - GRID_ROWS / 2 + 0.5) / (GRID_ROWS / 2), 2)
      ) / Math.SQRT2 // normalize to 0..1

      const freqBucket = Math.floor(Math.pow(distFromCenter, 1.5) * 255)

      layout.push({ x, z, freqBucket: Math.min(freqBucket, 255) })
    }
  }

  return layout
}

export { GRID_COLS, GRID_ROWS, GRID_SIZE, SPACING, HALF_SPAN }
