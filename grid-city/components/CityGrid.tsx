'use client'

import { useRef, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { Object3D, Color, InstancedMesh as InstancedMeshType } from 'three'
import { createGridLayout, GRID_SIZE } from '@/lib/gridLayout'
import { colorRampInto } from '@/lib/colorRamp'

const MAX_HEIGHT = 12
const LERP_SPEED = 0.15

interface CityGridProps {
  analyserRef: React.RefObject<AnalyserNode | null>
  freqDataRef: React.RefObject<Uint8Array | null>
  isPlaying: boolean
}

export default function CityGrid({ analyserRef, freqDataRef, isPlaying }: CityGridProps) {
  const meshRef = useRef<InstancedMeshType>(null)

  const layout = useMemo(() => createGridLayout(), [])
  const currentHeights = useMemo(() => new Float32Array(GRID_SIZE), [])
  const targetHeights = useMemo(() => new Float32Array(GRID_SIZE), [])
  const bucketsBuffer = useMemo(() => new Float32Array(256), [])
  const colorBuffer = useMemo(() => new Float32Array(3), [])
  const tempObject = useMemo(() => new Object3D(), [])
  const tempColor = useMemo(() => new Color(), [])

  useFrame(({ clock }) => {
    const mesh = meshRef.current
    if (!mesh) return

    const analyser = analyserRef.current
    const freqData = freqDataRef.current
    const audioActive = isPlaying && analyser !== null && freqData !== null
    const time = clock.getElapsedTime()

    if (audioActive && freqData) {
      analyser!.getByteFrequencyData(freqData as Uint8Array<ArrayBuffer>)

      // Log-scale bucketing into 256 values
      const bins = freqData.length
      for (let i = 0; i < 256; i++) {
        const start = Math.floor(Math.pow(i / 256, 2) * bins)
        const end = Math.floor(Math.pow((i + 1) / 256, 2) * bins)
        let sum = 0
        const actualEnd = Math.max(end, start + 1)
        const count = actualEnd - start
        for (let j = start; j < actualEnd; j++) sum += freqData[j]
        bucketsBuffer[i] = sum / count / 255
      }

      // Set target heights from frequency data
      for (let i = 0; i < GRID_SIZE; i++) {
        const bucket = layout[i].freqBucket
        targetHeights[i] = Math.pow(bucketsBuffer[bucket], 0.7) * MAX_HEIGHT + 0.1
      }
    } else {
      // Idle wave animation
      for (let i = 0; i < GRID_SIZE; i++) {
        targetHeights[i] = (Math.sin(time * 2 + i * 0.4) * 0.5 + 0.5) * 0.3 * MAX_HEIGHT + 0.1
      }
    }

    // Lerp current heights toward target
    for (let i = 0; i < GRID_SIZE; i++) {
      currentHeights[i] += (targetHeights[i] - currentHeights[i]) * LERP_SPEED
    }

    // Update instance transforms and colors
    for (let i = 0; i < GRID_SIZE; i++) {
      const h = currentHeights[i]
      const { x, z } = layout[i]

      tempObject.position.set(x, h / 2, z) // y = scaleY / 2 so columns grow upward
      tempObject.scale.set(0.8, h, 0.8)
      tempObject.updateMatrix()
      mesh.setMatrixAt(i, tempObject.matrix)

      // Color from height
      const normalizedH = Math.min(1.0, h / MAX_HEIGHT)
      colorRampInto(normalizedH, colorBuffer, 0, 1.0)
      tempColor.setRGB(colorBuffer[0], colorBuffer[1], colorBuffer[2])
      mesh.setColorAt(i, tempColor)
    }

    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  })

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, GRID_SIZE]}>
      <boxGeometry args={[1, 1, 1]} />
      <meshBasicMaterial />
    </instancedMesh>
  )
}
