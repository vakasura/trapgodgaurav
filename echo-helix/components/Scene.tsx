'use client'

import { useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { PerspectiveCamera } from '@react-three/drei'
import { EffectComposer, Bloom } from '@react-three/postprocessing'
import HelixStrand from './HelixStrand'
import type { Group } from 'three'

interface SceneProps {
  analyserRef: React.RefObject<AnalyserNode | null>
  waveDataRef: React.RefObject<Uint8Array | null>
  freqDataRef: React.RefObject<Uint8Array | null>
  isPlaying: boolean
}

function CameraOrbit() {
  const groupRef = useRef<Group>(null)
  useFrame(() => {
    if (groupRef.current) {
      groupRef.current.rotation.y += 0.002
    }
  })
  return (
    <group ref={groupRef}>
      <PerspectiveCamera makeDefault position={[0, 0, 28]} fov={50} />
    </group>
  )
}

export default function Scene({ analyserRef, waveDataRef, freqDataRef, isPlaying }: SceneProps) {
  return (
    <div className="w-screen h-screen bg-black">
      <Canvas>
        <CameraOrbit />
        <HelixStrand analyserRef={analyserRef} waveDataRef={waveDataRef} freqDataRef={freqDataRef} isPlaying={isPlaying} />
        <EffectComposer>
          <Bloom luminanceThreshold={0.15} luminanceSmoothing={0.9} intensity={1.6} />
        </EffectComposer>
      </Canvas>
    </div>
  )
}
