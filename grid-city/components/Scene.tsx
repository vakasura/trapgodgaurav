'use client'

import { useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { PerspectiveCamera } from '@react-three/drei'
import CityGrid from './CityGrid'
import FloorPlane from './FloorPlane'
import type { PerspectiveCamera as PCam } from 'three'

interface SceneProps {
  analyserRef: React.RefObject<AnalyserNode | null>
  freqDataRef: React.RefObject<Uint8Array | null>
  isPlaying: boolean
}

function CameraFlythrough() {
  const camRef = useRef<PCam>(null)
  useFrame(() => {
    const cam = camRef.current
    if (!cam) return
    cam.position.z -= 0.015
    if (cam.position.z < -30) cam.position.z = 30
    cam.lookAt(0, 4, cam.position.z - 15)
  })
  return <PerspectiveCamera ref={camRef} makeDefault position={[0, 14, 30]} fov={55} />
}

export default function Scene({ analyserRef, freqDataRef, isPlaying }: SceneProps) {
  return (
    <div className="w-screen h-screen bg-black">
      <Canvas>
        <CameraFlythrough />
        <CityGrid analyserRef={analyserRef} freqDataRef={freqDataRef} isPlaying={isPlaying} />
        <FloorPlane />
      </Canvas>
    </div>
  )
}
