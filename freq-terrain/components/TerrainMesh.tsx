'use client'

import { useRef, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { BufferAttribute, PlaneGeometry } from 'three'
import { colorRampInto } from '@/lib/colorRamp'

const COLS = 64
const ROWS = 100
const WIDTH = 40
const DEPTH = 60
const MAX_HEIGHT = 12
const VERTEX_COUNT = (COLS + 1) * (ROWS + 1)
const STRIDE = COLS + 1 // vertices per row

// Beat detection config
const BASS_END = 6         // first N buckets = sub-bass/bass
const MID_START = 6
const MID_END = 24
const HIGH_START = 24

interface TerrainMeshProps {
  analyserRef: React.RefObject<AnalyserNode | null>
  freqDataRef: React.RefObject<Uint8Array | null>
  isPlaying: boolean
}

export default function TerrainMesh({ analyserRef, freqDataRef, isPlaying }: TerrainMeshProps) {
  const wireGeoRef = useRef<PlaneGeometry>(null)
  const solidGeoRef = useRef<PlaneGeometry>(null)
  const colorsInitialized = useRef(false)

  // Pre-allocate ALL typed arrays outside the animation loop
  const heightBuffer = useMemo(() => new Float32Array(VERTEX_COUNT), [])
  const colorBuffer = useMemo(() => new Float32Array(VERTEX_COUNT * 3), [])
  const bucketsBuffer = useMemo(() => new Float32Array(STRIDE), [])
  const hData = useMemo(() => new Float32Array(VERTEX_COUNT), [])

  // Beat detection state
  const beatState = useMemo(() => ({
    // Energy history for beat detection
    bassEnergy: 0,
    bassEnergyPrev: 0,
    bassEnergyAvg: 0,
    midEnergy: 0,
    highEnergy: 0,
    // Beat pulse values (decay over time)
    bassPulse: 0,
    midPulse: 0,
    highPulse: 0,
    // Overall energy for dynamic gain
    overallEnergy: 0,
    overallEnergySmoothed: 0,
    // Running average for adaptive threshold
    bassHistory: new Float32Array(30),
    bassHistoryIdx: 0,
    // Peak tracker for auto-gain
    peakEnergy: 0.001,
    // Frame counter for ripple effects
    frame: 0,
  }), [])

  useFrame(({ clock }) => {
    const wireGeo = wireGeoRef.current
    const solidGeo = solidGeoRef.current
    if (!wireGeo || !solidGeo) return

    // Initialize color attributes on first frame if needed
    if (!colorsInitialized.current) {
      for (const geo of [wireGeo, solidGeo]) {
        const count = geo.attributes.position.count
        const colors = new Float32Array(count * 3)
        geo.setAttribute('color', new BufferAttribute(colors, 3))
      }
      colorsInitialized.current = true
    }

    const analyser = analyserRef.current
    const freqData = freqDataRef.current
    const audioActive = isPlaying && analyser !== null && freqData !== null

    if (audioActive) {
      const bs = beatState
      bs.frame++

      // Lower smoothing for snappier response
      analyser.smoothingTimeConstant = 0.4

      // 1. Get frequency data
      analyser.getByteFrequencyData(freqData as Uint8Array<ArrayBuffer>)

      // 2. Log-scale bucketing into STRIDE values
      const bins = freqData.length
      for (let i = 0; i < STRIDE; i++) {
        const start = Math.floor(Math.pow(i / STRIDE, 2) * bins)
        const end = Math.floor(Math.pow((i + 1) / STRIDE, 2) * bins)
        let sum = 0
        const count = Math.max(end - start, 1)
        const actualEnd = Math.max(end, start + 1)
        for (let j = start; j < actualEnd; j++) {
          sum += freqData[j]
        }
        bucketsBuffer[i] = sum / count / 255
      }

      // 3. Compute band energies
      let bassSum = 0, midSum = 0, highSum = 0, totalSum = 0
      for (let i = 0; i < STRIDE; i++) {
        const v = bucketsBuffer[i]
        totalSum += v
        if (i < BASS_END) bassSum += v
        else if (i < MID_END) midSum += v
        else highSum += v
      }
      bs.bassEnergyPrev = bs.bassEnergy
      bs.bassEnergy = bassSum / BASS_END
      bs.midEnergy = midSum / (MID_END - MID_START)
      bs.highEnergy = highSum / (STRIDE - HIGH_START)
      bs.overallEnergy = totalSum / STRIDE

      // Adaptive bass threshold using running average
      bs.bassHistory[bs.bassHistoryIdx % 30] = bs.bassEnergy
      bs.bassHistoryIdx++
      let avgBass = 0
      const histLen = Math.min(bs.bassHistoryIdx, 30)
      for (let i = 0; i < histLen; i++) avgBass += bs.bassHistory[i]
      avgBass /= histLen
      bs.bassEnergyAvg = avgBass

      // Auto-gain: track peak energy and normalize
      bs.peakEnergy = Math.max(bs.peakEnergy * 0.999, bs.overallEnergy, 0.001)
      bs.overallEnergySmoothed += (bs.overallEnergy - bs.overallEnergySmoothed) * 0.1

      // 4. Beat detection - bass hit when energy spikes above running average
      const bassThreshold = Math.max(bs.bassEnergyAvg * 1.4, 0.15)
      if (bs.bassEnergy > bassThreshold && bs.bassEnergy > bs.bassEnergyPrev * 1.1) {
        bs.bassPulse = Math.min(1.0, bs.bassEnergy * 2.0)
      }

      // Mid-range pulse (snares, vocals)
      if (bs.midEnergy > 0.3) {
        bs.midPulse = Math.max(bs.midPulse, bs.midEnergy * 1.2)
      }

      // High pulse (hats, cymbals)
      if (bs.highEnergy > 0.2) {
        bs.highPulse = Math.max(bs.highPulse, bs.highEnergy)
      }

      // Decay pulses
      bs.bassPulse *= 0.85
      bs.midPulse *= 0.88
      bs.highPulse *= 0.90

      // 5. Dynamic gain - boost quiet sections, tame loud ones
      const gain = 0.5 / Math.max(bs.peakEnergy, 0.001)
      const dynamicGain = Math.min(Math.max(gain, 0.8), 3.0)

      // 6. Scroll terrain
      hData.copyWithin(0, STRIDE, STRIDE * (ROWS + 1))

      // 7. Write new front row with enhanced data
      const rowOffset = ROWS * STRIDE
      const time = clock.getElapsedTime()
      const centerCol = COLS / 2

      for (let col = 0; col < STRIDE; col++) {
        let val = bucketsBuffer[col] * dynamicGain

        // Apply power curve for more contrast (quiet stays quiet, loud pops more)
        val = Math.pow(val, 0.7)

        // Bass pulse: radial wave from center
        const distFromCenter = Math.abs(col - centerCol) / centerCol
        val += bs.bassPulse * (1.0 - distFromCenter * 0.6) * 0.6

        // Mid pulse: lateral wave pattern
        val += bs.midPulse * Math.sin(col * 0.3 + time * 4.0) * 0.25

        // High frequencies: shimmer/sparkle at edges
        if (col < 8 || col > STRIDE - 8) {
          val += bs.highPulse * Math.sin(col * 2.0 + time * 12.0) * 0.15
        }

        hData[rowOffset + col] = Math.min(val, 1.0)
      }

      // 8. Compute heights with multi-directional effects
      for (let row = 0; row <= ROWS; row++) {
        const normalizedRow = row / ROWS
        const rowDist = 1.0 - normalizedRow // 1.0 at front, 0.0 at back

        for (let col = 0; col <= COLS; col++) {
          const idx = row * STRIDE + col
          let h = hData[idx]
          const normalizedCol = col / COLS
          const distFromCenter = Math.abs(normalizedCol - 0.5) * 2.0

          // --- Multi-directional effects ---

          // Lateral bass ripple: propagates outward from center on beat
          const ripplePhase = distFromCenter * 6.0 - bs.bassPulse * 8.0 + time * 2.0
          h += Math.sin(ripplePhase) * bs.bassPulse * 0.15 * rowDist

          // Vertical breathing: whole terrain rises/falls with overall energy
          h += bs.overallEnergySmoothed * 0.12

          // Cross-wave: diagonal wave that moves perpendicular to scroll direction
          const crossWave = Math.sin(normalizedCol * 8.0 + time * 3.0 + normalizedRow * 2.0)
          h += crossWave * bs.midPulse * 0.08

          // Bass column emphasis: center columns get extra height on bass hits
          const centerBoost = Math.max(0, 1.0 - distFromCenter * 1.5)
          h += centerBoost * bs.bassPulse * 0.3

          // Edge lift on high frequencies
          const edgeBoost = Math.pow(distFromCenter, 2.0)
          h += edgeBoost * bs.highPulse * 0.2

          heightBuffer[idx] = h

          // Enhanced color: combine height with beat pulses for more vivid colors on hits
          const colorT = Math.min(1.0, h + bs.bassPulse * 0.2)
          // Flash brighter on bass hits
          const beatBrightness = 1.0 + bs.bassPulse * 0.4
          colorRampInto(colorT, colorBuffer, idx * 3, beatBrightness)
        }
      }
    } else {
      // --- Idle sine wave animation ---
      const time = clock.getElapsedTime()

      for (let row = 0; row <= ROWS; row++) {
        const normalizedRow = row / ROWS
        for (let col = 0; col <= COLS; col++) {
          const normalizedCol = col / COLS
          const idx = row * STRIDE + col

          const h =
            Math.sin(normalizedCol * 6.0 + time * 0.8) *
            Math.cos(normalizedRow * 4.0 + time * 0.5) *
            0.4

          heightBuffer[idx] = h

          const t = (h + 0.4) / 0.8
          colorRampInto(t, colorBuffer, idx * 3, 1.0)
        }
      }

      // Clear state when audio stops
      hData.fill(0)
      beatState.bassPulse = 0
      beatState.midPulse = 0
      beatState.highPulse = 0
      beatState.bassHistoryIdx = 0
      beatState.peakEnergy = 0.001
      beatState.overallEnergySmoothed = 0
    }

    // Update both geometries
    for (const geo of [wireGeo, solidGeo]) {
      const pos = geo.attributes.position
      const col = geo.attributes.color

      for (let i = 0; i < VERTEX_COUNT; i++) {
        pos.setZ(i, heightBuffer[i] * MAX_HEIGHT)
      }

      const colorAttr = col as BufferAttribute
      colorAttr.array.set(colorBuffer)

      pos.needsUpdate = true
      col.needsUpdate = true
    }
  })

  return (
    <group>
      {/* Wireframe pass */}
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry ref={wireGeoRef} args={[WIDTH, DEPTH, COLS, ROWS]} />
        <meshBasicMaterial vertexColors wireframe />
      </mesh>

      {/* Solid fill pass */}
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry ref={solidGeoRef} args={[WIDTH, DEPTH, COLS, ROWS]} />
        <meshBasicMaterial vertexColors transparent opacity={0.1} />
      </mesh>
    </group>
  )
}
