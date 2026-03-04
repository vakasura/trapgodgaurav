'use client'

import { useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { PerspectiveCamera } from '@react-three/drei'
import ParticleField from './ParticleField'
import type { PerspectiveCamera as PerspectiveCameraType } from 'three'

interface SceneProps {
  analyserRef: React.RefObject<AnalyserNode | null>
  freqDataRef: React.RefObject<Uint8Array | null>
  isPlaying: boolean
}

function CameraRig() {
  const camRef = useRef<PerspectiveCameraType>(null)
  useFrame(() => {
    if (camRef.current) {
      camRef.current.rotation.z += 0.0003
    }
  })
  return <PerspectiveCamera ref={camRef} makeDefault position={[0, 18, 30]} fov={55} />
}

export default function Scene({ analyserRef, freqDataRef, isPlaying }: SceneProps) {
  return (
    <div className="w-screen h-screen bg-black">
      <Canvas>
        <CameraRig />
        <ParticleField analyserRef={analyserRef} freqDataRef={freqDataRef} isPlaying={isPlaying} />
      </Canvas>
    </div>
  )
}
