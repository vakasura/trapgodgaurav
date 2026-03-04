'use client'

import { useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { PerspectiveCamera, OrbitControls } from '@react-three/drei'
import { EffectComposer, Bloom } from '@react-three/postprocessing'
import TerrainMesh from '@/components/visualizers/TerrainMesh'
import SphereMesh from '@/components/visualizers/SphereMesh'
import ParticleField from '@/components/visualizers/ParticleField'
import HelixStrand from '@/components/visualizers/HelixStrand'
import CityGrid from '@/components/visualizers/CityGrid'
import FloorPlane from '@/components/visualizers/FloorPlane'
import type { Group, PerspectiveCamera as PCam } from 'three'

export type VisualizerMode = 'terrain' | 'sphere' | 'galaxy' | 'helix' | 'city'

interface SceneProps {
  analyserRef: React.RefObject<AnalyserNode | null>
  freqDataRef: React.RefObject<Uint8Array | null>
  waveDataRef: React.RefObject<Uint8Array | null>
  isPlaying: boolean
  visualizer: VisualizerMode
}

function CameraOrbitHelix() {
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

function GalaxyCameraRig() {
  const camRef = useRef<PCam>(null)
  useFrame(() => {
    if (camRef.current) {
      camRef.current.rotation.z += 0.0003
    }
  })
  return <PerspectiveCamera ref={camRef} makeDefault position={[0, 18, 30]} fov={55} />
}

function CityFlythrough() {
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

function SceneContent({ analyserRef, freqDataRef, waveDataRef, isPlaying, visualizer }: SceneProps) {
  return (
    <>
      {/* Cameras */}
      {visualizer === 'terrain' && (
        <>
          <PerspectiveCamera makeDefault position={[0, 20, 25]} fov={50} />
          <OrbitControls enableDamping dampingFactor={0.12} minDistance={10} maxDistance={80} target={[0, 0, 0]} />
        </>
      )}
      {visualizer === 'sphere' && (
        <>
          <PerspectiveCamera makeDefault position={[0, 0, 18]} fov={50} />
          <OrbitControls enableDamping dampingFactor={0.12} minDistance={8} maxDistance={40} />
        </>
      )}
      {visualizer === 'galaxy' && <GalaxyCameraRig />}
      {visualizer === 'helix' && <CameraOrbitHelix />}
      {visualizer === 'city' && <CityFlythrough />}

      {/* Visualizer meshes */}
      {visualizer === 'terrain' && (
        <TerrainMesh analyserRef={analyserRef} freqDataRef={freqDataRef} isPlaying={isPlaying} />
      )}
      {visualizer === 'sphere' && (
        <SphereMesh analyserRef={analyserRef} freqDataRef={freqDataRef} isPlaying={isPlaying} />
      )}
      {visualizer === 'galaxy' && (
        <ParticleField analyserRef={analyserRef} freqDataRef={freqDataRef} isPlaying={isPlaying} />
      )}
      {visualizer === 'helix' && (
        <HelixStrand analyserRef={analyserRef} waveDataRef={waveDataRef} freqDataRef={freqDataRef} isPlaying={isPlaying} />
      )}
      {visualizer === 'city' && (
        <>
          <CityGrid analyserRef={analyserRef} freqDataRef={freqDataRef} isPlaying={isPlaying} />
          <FloorPlane />
        </>
      )}

      {/* Post-processing: Bloom for sphere and helix */}
      {(visualizer === 'sphere' || visualizer === 'helix') && (
        <EffectComposer>
          <Bloom
            luminanceThreshold={visualizer === 'helix' ? 0.15 : 0.2}
            luminanceSmoothing={0.9}
            intensity={visualizer === 'helix' ? 1.6 : 1.4}
          />
        </EffectComposer>
      )}
    </>
  )
}

export default function Scene(props: SceneProps) {
  return (
    <div className="w-screen h-screen bg-black">
      <Canvas key={props.visualizer}>
        <SceneContent {...props} />
      </Canvas>
    </div>
  )
}
