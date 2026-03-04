'use client'

import { Canvas } from '@react-three/fiber'
import { PerspectiveCamera } from '@react-three/drei'
import { EffectComposer, Bloom } from '@react-three/postprocessing'
import SphereMesh from './SphereMesh'

interface SceneProps {
  analyserRef: React.RefObject<AnalyserNode | null>
  freqDataRef: React.RefObject<Uint8Array | null>
  isPlaying: boolean
}

export default function Scene({ analyserRef, freqDataRef, isPlaying }: SceneProps) {
  return (
    <div className="w-screen h-screen bg-black">
      <Canvas>
        <PerspectiveCamera makeDefault position={[0, 0, 18]} fov={50} />
        <SphereMesh
          analyserRef={analyserRef}
          freqDataRef={freqDataRef}
          isPlaying={isPlaying}
        />
        <EffectComposer>
          <Bloom
            luminanceThreshold={0.2}
            luminanceSmoothing={0.9}
            intensity={1.4}
          />
        </EffectComposer>
      </Canvas>
    </div>
  )
}
