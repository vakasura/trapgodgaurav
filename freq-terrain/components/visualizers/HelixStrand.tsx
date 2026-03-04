'use client'

import { useRef, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Vector3,
  Line,
  LineBasicMaterial,
  TubeGeometry,
  Mesh,
} from 'three'
import type { Group } from 'three'
import { helixPointInto } from '@/lib/helixMath'

const HELIX_POINTS = 256
const TUBE_SEGMENTS = 256
const TUBE_RADIUS = 0.06
const TUBE_RADIAL = 8
const TRAIL_COUNT = 12

interface HelixStrandProps {
  analyserRef: React.RefObject<AnalyserNode | null>
  waveDataRef: React.RefObject<Uint8Array | null>
  freqDataRef: React.RefObject<Uint8Array | null>
  isPlaying: boolean
}

export default function HelixStrand({ analyserRef, waveDataRef, freqDataRef, isPlaying }: HelixStrandProps) {
  const groupRef = useRef<Group>(null)
  const mainMeshRef = useRef<Mesh>(null)
  const trailsGroupRef = useRef<Group>(null)
  const initialized = useRef(false)

  // Pre-allocate helix point buffer
  const helixBuffer = useMemo(() => new Float32Array(HELIX_POINTS * 3), [])
  // Downsampled waveform
  const waveformBuffer = useMemo(() => new Float32Array(HELIX_POINTS), [])
  // Ring buffer for ghost trails (store point arrays)
  const trailRing = useMemo(() => {
    const trails: Float32Array[] = []
    for (let i = 0; i < TRAIL_COUNT; i++) {
      trails.push(new Float32Array(HELIX_POINTS * 3))
    }
    return trails
  }, [])
  const trailIdx = useRef(0)
  const frameCount = useRef(0)

  // Trail line objects
  const trailLines = useMemo(() => {
    const lines: Line[] = []
    for (let i = 0; i < TRAIL_COUNT; i++) {
      const geo = new BufferGeometry()
      const positions = new Float32Array(HELIX_POINTS * 3)
      geo.setAttribute('position', new BufferAttribute(positions, 3))
      const opacity = ((TRAIL_COUNT - i) / TRAIL_COUNT) * 0.3
      // Color transitions from cyan to magenta as trails age
      const t = i / TRAIL_COUNT
      const r = t
      const g = (1 - t) * 0.8
      const b = 0.9 + t * 0.1
      const mat = new LineBasicMaterial({ color: ((Math.floor(r * 255) << 16) | (Math.floor(g * 255) << 8) | Math.floor(b * 255)), transparent: true, opacity })
      lines.push(new Line(geo, mat))
    }
    return lines
  }, [])

  // Suppress unused variable warning — freqDataRef is available for future extensions
  void freqDataRef

  useFrame(({ clock }) => {
    const group = groupRef.current
    if (!group) return

    // Add trail lines to scene on first frame
    if (!initialized.current && trailsGroupRef.current) {
      for (const line of trailLines) {
        trailsGroupRef.current.add(line)
      }
      initialized.current = true
    }

    const analyser = analyserRef.current
    const waveData = waveDataRef.current
    const audioActive = isPlaying && analyser !== null && waveData !== null
    const time = clock.getElapsedTime()

    // Get waveform data
    if (audioActive) {
      analyser.getByteTimeDomainData(waveData as Uint8Array<ArrayBuffer>)
      // Downsample to 256 points
      const step = waveData.length / HELIX_POINTS
      for (let i = 0; i < HELIX_POINTS; i++) {
        const idx = Math.floor(i * step)
        waveformBuffer[i] = (waveData[idx] - 128) / 128 // normalize to [-1, 1]
      }
    } else {
      // Idle breathing
      for (let i = 0; i < HELIX_POINTS; i++) {
        waveformBuffer[i] = Math.sin(time * 3 + i * 0.1) * 0.3
      }
    }

    // Compute helix points
    for (let i = 0; i < HELIX_POINTS; i++) {
      helixPointInto(i, waveformBuffer[i], HELIX_POINTS, helixBuffer, i * 3)
    }

    // Update main strand — use CatmullRomCurve3 + TubeGeometry
    if (mainMeshRef.current) {
      const points: Vector3[] = []
      for (let i = 0; i < HELIX_POINTS; i++) {
        points.push(new Vector3(helixBuffer[i * 3], helixBuffer[i * 3 + 1], helixBuffer[i * 3 + 2]))
      }
      const curve = new CatmullRomCurve3(points)
      const oldGeo = mainMeshRef.current.geometry
      mainMeshRef.current.geometry = new TubeGeometry(curve, TUBE_SEGMENTS, TUBE_RADIUS, TUBE_RADIAL, false)
      oldGeo.dispose()
    }

    // Store current points in trail ring buffer (every 3rd frame to space them out)
    frameCount.current++
    if (frameCount.current % 3 === 0) {
      const ringIdx = trailIdx.current % TRAIL_COUNT
      trailRing[ringIdx].set(helixBuffer)
      trailIdx.current++
    }

    // Update trail lines
    for (let t = 0; t < TRAIL_COUNT; t++) {
      const dataIdx = ((trailIdx.current - 1 - t) % TRAIL_COUNT + TRAIL_COUNT) % TRAIL_COUNT
      const line = trailLines[t]
      const posAttr = line.geometry.attributes.position as BufferAttribute
      ;(posAttr.array as Float32Array).set(trailRing[dataIdx])
      posAttr.needsUpdate = true
    }
  })

  return (
    <group ref={groupRef}>
      {/* Main helix tube */}
      <mesh ref={mainMeshRef}>
        <tubeGeometry args={[new CatmullRomCurve3([new Vector3(0, -8, 3.5), new Vector3(0, 8, 3.5)]), TUBE_SEGMENTS, TUBE_RADIUS, TUBE_RADIAL, false]} />
        <meshBasicMaterial color="#00ffff" />
      </mesh>
      {/* Ghost trails container */}
      <group ref={trailsGroupRef} />
    </group>
  )
}
