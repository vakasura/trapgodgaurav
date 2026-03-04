'use client'

import { useRef, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { BufferAttribute, BufferGeometry, Points } from 'three'
import { createGalaxyPositions, PARTICLE_COUNT } from '@/lib/particleInit'
import { galaxyColor } from '@/lib/colorRamp'

const N = PARTICLE_COUNT

interface ParticleFieldProps {
  analyserRef: React.RefObject<AnalyserNode | null>
  freqDataRef: React.RefObject<Uint8Array | null>
  isPlaying: boolean
}

export default function ParticleField({ analyserRef, freqDataRef, isPlaying }: ParticleFieldProps) {
  const pointsRef = useRef<Points>(null)
  const colorsInit = useRef(false)

  const { positions, phases, baseRadii } = useMemo(() => createGalaxyPositions(), [])
  const colorBuffer = useMemo(() => new Float32Array(N * 3), [])
  // Working copy of positions that we mutate each frame
  const livePositions = useMemo(() => new Float32Array(positions), [positions])

  const audioState = useMemo(() => ({
    bassEnergy: 0,
    trebleEnergy: 0,
    overallEnergy: 0,
    bassPulse: 0,
  }), [])

  useFrame(({ clock }) => {
    const pts = pointsRef.current
    if (!pts) return
    const geo = pts.geometry as BufferGeometry

    if (!colorsInit.current) {
      geo.setAttribute('color', new BufferAttribute(new Float32Array(N * 3), 3))
      // Initialize all colors to deep indigo
      for (let i = 0; i < N; i++) galaxyColor(0, colorBuffer, i * 3)
      colorsInit.current = true
    }

    const analyser = analyserRef.current
    const freqData = freqDataRef.current
    const audioActive = isPlaying && analyser !== null && freqData !== null
    const time = clock.getElapsedTime()
    const as = audioState

    if (audioActive) {
      analyser.getByteFrequencyData(freqData as Uint8Array<ArrayBuffer>)

      // Compute bass (bins 0-10) and treble (bins 200-400) energy
      let bassSum = 0, trebleSum = 0, totalSum = 0
      const bins = freqData.length
      for (let i = 0; i < bins; i++) {
        const v = freqData[i] / 255
        totalSum += v
        if (i < 11) bassSum += v
        if (i >= 200 && i < 400) trebleSum += v
      }
      as.bassEnergy = bassSum / 11
      as.trebleEnergy = trebleSum / 200
      as.overallEnergy = totalSum / bins

      if (as.bassEnergy > 0.35) as.bassPulse = Math.min(1.0, as.bassEnergy * 1.8)
      as.bassPulse *= 0.92
    } else {
      as.bassEnergy = 0
      as.trebleEnergy = 0
      as.overallEnergy = 0
      as.bassPulse *= 0.95
    }

    // Update particle positions
    const orbitalSpeed = 0.0005 + as.bassEnergy * 0.004
    const compressionFactor = 1.0 - as.bassEnergy * 0.3
    const scatterFactor = 1.0 + as.trebleEnergy * 0.5

    for (let i = 0; i < N; i++) {
      const i3 = i * 3
      const bx = positions[i3]
      const bz = positions[i3 + 2]
      const baseAngle = Math.atan2(bz, bx)
      const baseR = baseRadii[i]
      const phase = phases[i]

      // Orbit: rotate angle over time
      const angle = baseAngle + time * orbitalSpeed * (16 / Math.max(baseR, 1))

      // Radial modulation
      const r = baseR * compressionFactor * scatterFactor

      livePositions[i3] = Math.cos(angle) * r
      livePositions[i3 + 1] = positions[i3 + 1] + Math.sin(time * 0.5 + phase) * 0.15 + as.bassPulse * Math.sin(phase + time * 4) * 0.3
      livePositions[i3 + 2] = Math.sin(angle) * r

      // Color based on distance from center + energy
      const dist = r / 16
      const energy = Math.min(1.0, as.overallEnergy * 2.0 + as.bassPulse * 0.3 + (1 - dist) * 0.1)
      galaxyColor(energy, colorBuffer, i3)
    }

    // Update geometry
    const posAttr = geo.attributes.position as BufferAttribute
    posAttr.array.set(livePositions)
    posAttr.needsUpdate = true

    const colAttr = geo.attributes.color as BufferAttribute
    colAttr.array.set(colorBuffer)
    colAttr.needsUpdate = true
  })

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          array={livePositions}
          count={N}
          itemSize={3}
        />
      </bufferGeometry>
      <pointsMaterial
        vertexColors
        size={0.04}
        sizeAttenuation
        transparent
        opacity={0.85}
      />
    </points>
  )
}
