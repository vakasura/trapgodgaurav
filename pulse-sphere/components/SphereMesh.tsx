'use client'

import { useRef, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { IcosahedronGeometry, BufferAttribute, Vector3 } from 'three'
import type { Mesh } from 'three'
import { colorRampIridescent } from '@/lib/colorRamp'

const BASE_R = 5
const MAX_SPIKE = 4.0
const DETAIL = 5 // icosahedron subdivision level ~2562 vertices

interface SphereMeshProps {
  analyserRef: React.RefObject<AnalyserNode | null>
  freqDataRef: React.RefObject<Uint8Array | null>
  isPlaying: boolean
}

export default function SphereMesh({ analyserRef, freqDataRef, isPlaying }: SphereMeshProps) {
  const filledRef = useRef<Mesh>(null)
  const wireRef = useRef<Mesh>(null)
  const initialized = useRef(false)

  // Create geometry and pre-compute vertex data
  const { geo, wireGeo, vertexCount, baseDirections, polarAngles } = useMemo(() => {
    const g = new IcosahedronGeometry(1, DETAIL) // unit sphere, we scale manually
    const wg = new IcosahedronGeometry(1, DETAIL)
    const pos = g.attributes.position
    const count = pos.count
    const dirs = new Float32Array(count * 3)
    const angles = new Float32Array(count)
    const tempV = new Vector3()

    for (let i = 0; i < count; i++) {
      tempV.set(pos.getX(i), pos.getY(i), pos.getZ(i)).normalize()
      dirs[i * 3] = tempV.x
      dirs[i * 3 + 1] = tempV.y
      dirs[i * 3 + 2] = tempV.z
      // Polar angle: 0 at south pole, 1 at north pole
      angles[i] = (tempV.y + 1) / 2
    }

    return { geo: g, wireGeo: wg, vertexCount: count, baseDirections: dirs, polarAngles: angles }
  }, [])

  // Pre-allocate buffers
  const colorBuffer = useMemo(() => new Float32Array(vertexCount * 3), [vertexCount])
  const bucketsBuffer = useMemo(() => new Float32Array(64), [])

  // Beat detection state
  const beatState = useMemo(() => ({
    bassEnergy: 0,
    bassPulse: 0,
    overallEnergy: 0,
    peakEnergy: 0.001,
  }), [])

  useFrame(({ clock }) => {
    const filled = filledRef.current
    const wire = wireRef.current
    if (!filled || !wire) return

    // Initialize color attributes
    if (!initialized.current) {
      for (const mesh of [filled, wire]) {
        const g = mesh.geometry
        const colors = new Float32Array(g.attributes.position.count * 3)
        g.setAttribute('color', new BufferAttribute(colors, 3))
      }
      initialized.current = true
    }

    const analyser = analyserRef.current
    const freqData = freqDataRef.current
    const audioActive = isPlaying && analyser !== null && freqData !== null
    const time = clock.getElapsedTime()

    // Slow Y-axis rotation always
    filled.rotation.y += 0.003
    wire.rotation.y = filled.rotation.y

    const hueShift = Math.sin(time * 0.2) * 0.15

    if (audioActive) {
      analyser.getByteFrequencyData(freqData as Uint8Array<ArrayBuffer>)

      // Bucket into 64 bands (log scale)
      const bins = freqData.length
      for (let i = 0; i < 64; i++) {
        const start = Math.floor(Math.pow(i / 64, 2) * bins)
        const end = Math.floor(Math.pow((i + 1) / 64, 2) * bins)
        let sum = 0
        const count = Math.max(end - start, 1)
        const actualEnd = Math.max(end, start + 1)
        for (let j = start; j < actualEnd; j++) sum += freqData[j]
        bucketsBuffer[i] = sum / count / 255
      }

      // Beat detection
      const bs = beatState
      let totalE = 0
      let bassE = 0
      for (let i = 0; i < 64; i++) {
        totalE += bucketsBuffer[i]
        if (i < 8) bassE += bucketsBuffer[i]
      }
      bs.bassEnergy = bassE / 8
      bs.overallEnergy = totalE / 64
      bs.peakEnergy = Math.max(bs.peakEnergy * 0.999, bs.overallEnergy, 0.001)
      if (bs.bassEnergy > 0.4) bs.bassPulse = Math.min(1.0, bs.bassEnergy * 2.0)
      bs.bassPulse *= 0.88

      // Displace vertices
      for (let i = 0; i < vertexCount; i++) {
        const polar = polarAngles[i] // 0..1 (south to north)
        // Map polar angle to frequency bucket: equator (polar=0.5) = bass, poles = highs
        const freqT = Math.abs(polar - 0.5) * 2.0 // 0 at equator, 1 at poles
        const bucketIdx = Math.floor(freqT * 63)
        const freqVal = bucketsBuffer[bucketIdx]

        // Apply power curve for contrast
        const spikeAmount = Math.pow(freqVal, 0.6) * MAX_SPIKE

        // Bass pulse adds extra displacement everywhere
        const pulseAdd = bs.bassPulse * (1.0 - freqT * 0.5) * 1.0

        const r = BASE_R + spikeAmount + pulseAdd
        const dx = baseDirections[i * 3]
        const dy = baseDirections[i * 3 + 1]
        const dz = baseDirections[i * 3 + 2]

        // Update both geometries
        geo.attributes.position.setXYZ(i, dx * r, dy * r, dz * r)
        wireGeo.attributes.position.setXYZ(i, dx * r, dy * r, dz * r)

        // Color based on displacement
        const colorT = Math.min(1.0, (spikeAmount / MAX_SPIKE) + bs.bassPulse * 0.3)
        const brightness = 1.0 + bs.bassPulse * 0.5
        colorRampIridescent(colorT, hueShift, colorBuffer, i * 3, brightness)
      }
    } else {
      // Idle breathing animation
      for (let i = 0; i < vertexCount; i++) {
        const dx = baseDirections[i * 3]
        const dy = baseDirections[i * 3 + 1]
        const dz = baseDirections[i * 3 + 2]

        const breathe = Math.sin(time * 1.5 + i * 0.3) * 0.4
        const r = BASE_R + breathe

        geo.attributes.position.setXYZ(i, dx * r, dy * r, dz * r)
        wireGeo.attributes.position.setXYZ(i, dx * r, dy * r, dz * r)

        const colorT = (breathe + 0.4) / 0.8
        colorRampIridescent(colorT, hueShift, colorBuffer, i * 3, 1.0)
      }
    }

    // Update attributes
    for (const mesh of [filled, wire]) {
      mesh.geometry.attributes.position.needsUpdate = true
      const colAttr = mesh.geometry.attributes.color as BufferAttribute
      colAttr.array.set(colorBuffer)
      colAttr.needsUpdate = true
    }
  })

  return (
    <group>
      {/* Filled sphere */}
      <mesh ref={filledRef} geometry={geo}>
        <meshBasicMaterial vertexColors />
      </mesh>
      {/* Wireframe overlay */}
      <mesh ref={wireRef} geometry={wireGeo}>
        <meshBasicMaterial vertexColors wireframe transparent opacity={0.2} />
      </mesh>
    </group>
  )
}
