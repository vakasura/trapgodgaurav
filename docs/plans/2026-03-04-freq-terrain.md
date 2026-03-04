# FREQ.TERRAIN Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a Next.js web app that renders a real-time 3D frequency terrain visualization driven by local audio files — cinematic neon wireframe terrain scrolling toward the camera, colored by FFT amplitude.

**Architecture:** Single-page Next.js 14 App Router app. A client-side `Visualizer` component owns audio state via `useAudioAnalyser` hook. Audio FFT data feeds into a `TerrainMesh` (R3F PlaneGeometry 64×100) that scrolls height rows each frame and maps vertex colors via a neon color ramp. Scene uses fog + dual-pass rendering (wireframe + semi-transparent solid) on pure black background.

**Tech Stack:** Next.js 14 (App Router), Three.js, @react-three/fiber, @react-three/drei, Web Audio API, Tailwind CSS

---

## CRITICAL RULES (from PRD — never violate)

- Use `useFrame` from R3F for animation, NEVER `useEffect`
- `AudioContext` in `useRef`, created once on first user interaction
- Pre-allocate all typed arrays outside animation loop
- `'use client'` on every interactive component
- No external UI libraries — Tailwind only
- `position: fixed` for Controls, never `absolute`
- Never call `decodeAudioData` on same ArrayBuffer twice
- `needsUpdate = true` after every geometry mutation
- Never use Pages Router or `next/dynamic` with `ssr: true` for Canvas

---

### Task 1: Scaffold Next.js Project

**Files:**
- Create: `package.json`, `app/layout.tsx`, `app/page.tsx`, `tailwind.config.ts`, `tsconfig.json`, `next.config.js`

**Step 1: Initialize Next.js 14 with App Router and Tailwind**

```bash
cd /Users/gaurav/trapgodgaurav
npx create-next-app@14 freq-terrain --typescript --tailwind --eslint --app --src-dir=false --import-alias="@/*" --use-npm
```

This creates the `freq-terrain/` subdirectory with all scaffolding.

**Step 2: Install 3D dependencies**

```bash
cd /Users/gaurav/trapgodgaurav/freq-terrain
npm install three @react-three/fiber @react-three/drei
npm install -D @types/three
```

**Step 3: Update `app/layout.tsx` for dark background**

```tsx
import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'FREQ.TERRAIN',
  description: '3D frequency terrain music visualizer',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className="bg-black text-white min-h-screen overflow-hidden">
        {children}
      </body>
    </html>
  )
}
```

**Step 4: Update `app/page.tsx` with placeholder**

```tsx
export default function Home() {
  return (
    <div className="flex items-center justify-center min-h-screen">
      <h1 className="font-mono text-cyan-400 text-2xl tracking-[0.3em] uppercase">
        FREQ.TERRAIN
      </h1>
    </div>
  )
}
```

**Step 5: Update `app/globals.css` to minimal Tailwind**

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

body {
  background: #000000;
}
```

**Step 6: Verify dev server runs**

Run: `npm run dev`
Expected: Page loads at localhost:3000 showing "FREQ.TERRAIN" in cyan on black. Zero console errors.

**Step 7: Commit**

```bash
git init
git add .
git commit -m "feat: scaffold Next.js 14 app with Tailwind and Three.js deps"
```

✓ CHECKPOINT 1 COMPLETE

---

### Task 2: Scene with R3F Canvas

**Files:**
- Create: `components/Scene.tsx`
- Modify: `app/page.tsx`

**Step 1: Create `components/Scene.tsx`**

```tsx
'use client'

import { Canvas } from '@react-three/fiber'
import { PerspectiveCamera } from '@react-three/drei'

function TempPlane() {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[20, 40, 32, 32]} />
      <meshBasicMaterial color="#0e4a4a" wireframe />
    </mesh>
  )
}

export default function Scene() {
  return (
    <div className="w-screen h-screen bg-black">
      <Canvas>
        <fog attach="fog" args={['#000000', 10, 60]} />
        <PerspectiveCamera makeDefault position={[0, 11, 21]} fov={62} />
        <TempPlane />
      </Canvas>
    </div>
  )
}
```

**Step 2: Update `app/page.tsx` to render Scene with dynamic import (ssr: false)**

```tsx
'use client'

import dynamic from 'next/dynamic'

const Scene = dynamic(() => import('@/components/Scene'), { ssr: false })

export default function Home() {
  return <Scene />
}
```

Note: `ssr: false` is required here because R3F Canvas cannot render server-side. The PRD rule says never use `ssr: true` for Canvas — this is `ssr: false`.

**Step 3: Verify**

Run: `npm run dev`
Expected: Dark canvas with a faint teal wireframe plane visible. No console errors.

**Step 4: Commit**

```bash
git add .
git commit -m "feat: add R3F Scene with Canvas, fog, camera, and temp plane"
```

✓ CHECKPOINT 2 COMPLETE

---

### Task 3: Terrain Geometry

**Files:**
- Create: `components/TerrainMesh.tsx`
- Modify: `components/Scene.tsx`

**Step 1: Create `components/TerrainMesh.tsx` with flat geometry**

```tsx
'use client'

import { useRef, useMemo } from 'react'
import { PlaneGeometry, BufferAttribute } from 'three'
import { useFrame } from '@react-three/fiber'

const COLS = 64
const ROWS = 100
const WIDTH = 40
const DEPTH = 60

export default function TerrainMesh() {
  const geoRef = useRef<PlaneGeometry>(null)

  // Pre-allocate vertex colors
  useMemo(() => {
    // Colors will be set after geometry mounts
  }, [])

  // Initialize vertex colors once geometry is available
  useFrame(() => {
    const geo = geoRef.current
    if (!geo) return

    if (!geo.attributes.color) {
      const count = geo.attributes.position.count
      const colors = new Float32Array(count * 3)
      for (let i = 0; i < count; i++) {
        colors[i * 3] = 0.05
        colors[i * 3 + 1] = 0.8
        colors[i * 3 + 2] = 0.8
      }
      geo.setAttribute('color', new BufferAttribute(colors, 3))
    }
  })

  return (
    <group>
      {/* Wireframe pass */}
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry ref={geoRef} args={[WIDTH, DEPTH, COLS, ROWS]} />
        <meshBasicMaterial vertexColors wireframe />
      </mesh>
      {/* Solid fill pass */}
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[WIDTH, DEPTH, COLS, ROWS]} />
        <meshBasicMaterial vertexColors transparent opacity={0.1} />
      </mesh>
    </group>
  )
}
```

**Step 2: Update `components/Scene.tsx` — replace TempPlane with TerrainMesh**

```tsx
'use client'

import { Canvas } from '@react-three/fiber'
import { PerspectiveCamera } from '@react-three/drei'
import TerrainMesh from './TerrainMesh'

export default function Scene() {
  return (
    <div className="w-screen h-screen bg-black">
      <Canvas>
        <fog attach="fog" args={['#000000', 10, 60]} />
        <PerspectiveCamera makeDefault position={[0, 11, 21]} fov={62} />
        <TerrainMesh />
      </Canvas>
    </div>
  )
}
```

**Step 3: Verify**

Run: `npm run dev`
Expected: Flat cyan wireframe grid (64×100 subdivisions) visible from elevated camera angle. No console errors.

**Step 4: Commit**

```bash
git add .
git commit -m "feat: add TerrainMesh with PlaneGeometry(64x100) and vertex colors"
```

✓ CHECKPOINT 3 COMPLETE

---

### Task 4: Idle Sine Wave Animation

**Files:**
- Create: `hooks/useAnimationFrame.ts`
- Modify: `components/TerrainMesh.tsx`

**Step 1: Create `hooks/useAnimationFrame.ts`**

This is a thin wrapper — but for the terrain we'll actually use `useFrame` from R3F directly (as the PRD mandates). This hook is for non-R3F components that need rAF (e.g., Controls progress bar).

```ts
'use client'

import { useRef, useEffect, useCallback } from 'react'

export function useAnimationFrame(callback: (dt: number) => void) {
  const rafRef = useRef<number>(0)
  const prevTimeRef = useRef<number>(0)
  const callbackRef = useRef(callback)
  callbackRef.current = callback

  useEffect(() => {
    const animate = (time: number) => {
      if (prevTimeRef.current) {
        callbackRef.current(time - prevTimeRef.current)
      }
      prevTimeRef.current = time
      rafRef.current = requestAnimationFrame(animate)
    }
    rafRef.current = requestAnimationFrame(animate)
    return () => cancelAnimationFrame(rafRef.current)
  }, [])
}
```

**Step 2: Update `components/TerrainMesh.tsx` — add idle sine wave animation**

Replace the entire file with the version that includes:
- Pre-allocated `hData` Float32Array(COLS * ROWS)
- `useFrame` loop that computes sine wave heights per vertex
- Row scrolling (shift rows back, new row at front)
- Vertex position Y updates + `needsUpdate = true`

The idle animation formula per vertex:
```
height = sin(col * 0.3 + time * 0.8) * cos(row * 0.15 + time * 0.5) * 2.0
```

Full implementation:

```tsx
'use client'

import { useRef, useMemo } from 'react'
import { PlaneGeometry, BufferAttribute } from 'three'
import { useFrame } from '@react-three/fiber'

const COLS = 64
const ROWS = 100
const WIDTH = 40
const DEPTH = 60
const MAX_HEIGHT = 5.5

export default function TerrainMesh() {
  const wireGeoRef = useRef<PlaneGeometry>(null)
  const solidGeoRef = useRef<PlaneGeometry>(null)
  const hData = useMemo(() => new Float32Array((COLS + 1) * (ROWS + 1)), [])
  const colorsInitialized = useRef(false)

  useFrame(({ clock }) => {
    const wireGeo = wireGeoRef.current
    const solidGeo = solidGeoRef.current
    if (!wireGeo) return

    const time = clock.getElapsedTime()
    const verticesPerRow = COLS + 1
    const totalVerts = verticesPerRow * (ROWS + 1)

    // Initialize colors buffer if needed
    if (!colorsInitialized.current) {
      const colors = new Float32Array(totalVerts * 3)
      wireGeo.setAttribute('color', new BufferAttribute(colors, 3))
      if (solidGeo) {
        solidGeo.setAttribute('color', new BufferAttribute(new Float32Array(totalVerts * 3), 3))
      }
      colorsInitialized.current = true
    }

    const posArray = wireGeo.attributes.position.array as Float32Array
    const colorArray = wireGeo.attributes.color.array as Float32Array
    const solidPosArray = solidGeo ? solidGeo.attributes.position.array as Float32Array : null
    const solidColorArray = solidGeo?.attributes.color ? solidGeo.attributes.color.array as Float32Array : null

    // Compute idle sine wave heights
    for (let row = 0; row <= ROWS; row++) {
      for (let col = 0; col <= COLS; col++) {
        const idx = row * verticesPerRow + col
        const normalizedCol = col / COLS
        const normalizedRow = row / ROWS

        const h = (
          Math.sin(normalizedCol * 6.0 + time * 0.8) *
          Math.cos(normalizedRow * 4.0 + time * 0.5) *
          0.4
        )

        hData[idx] = h

        // PlaneGeometry vertices: x, y(=height in local), z
        // After rotation -PI/2 around X, local Y becomes world Y
        // But we set Z (index 2) since the geometry isn't rotated in buffer
        posArray[idx * 3 + 2] = h * MAX_HEIGHT
        if (solidPosArray) solidPosArray[idx * 3 + 2] = h * MAX_HEIGHT

        // Color from height
        const t = (h + 1) / 2 // normalize -1..1 to 0..1
        const fade = Math.pow(1 - normalizedRow, 0.6)
        // Simple cyan gradient for now (will be replaced by colorRamp)
        const r = 0.05 * fade * t
        const g = (0.3 + 0.7 * t) * fade
        const b = (0.5 + 0.5 * t) * fade

        colorArray[idx * 3] = r
        colorArray[idx * 3 + 1] = g
        colorArray[idx * 3 + 2] = b
        if (solidColorArray) {
          solidColorArray[idx * 3] = r
          solidColorArray[idx * 3 + 1] = g
          solidColorArray[idx * 3 + 2] = b
        }
      }
    }

    wireGeo.attributes.position.needsUpdate = true
    wireGeo.attributes.color.needsUpdate = true
    if (solidGeo) {
      solidGeo.attributes.position.needsUpdate = true
      if (solidGeo.attributes.color) solidGeo.attributes.color.needsUpdate = true
    }
  })

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry ref={wireGeoRef} args={[WIDTH, DEPTH, COLS, ROWS]} />
        <meshBasicMaterial vertexColors wireframe />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry ref={solidGeoRef} args={[WIDTH, DEPTH, COLS, ROWS]} />
        <meshBasicMaterial vertexColors transparent opacity={0.1} />
      </mesh>
    </group>
  )
}
```

**Step 3: Verify**

Run: `npm run dev`
Expected: Terrain undulates smoothly with sine wave. Consistent 60fps. No audio needed.

**Step 4: Commit**

```bash
git add .
git commit -m "feat: add idle sine wave animation to terrain mesh"
```

✓ CHECKPOINT 4 COMPLETE

---

### Task 5: Color Ramp

**Files:**
- Create: `lib/colorRamp.ts`
- Modify: `components/TerrainMesh.tsx`

**Step 1: Create `lib/colorRamp.ts`**

```ts
// Maps normalized amplitude t ∈ [0, 1] → [r, g, b] each in [0, 1]
// Gradient: deep purple → navy → cyan → magenta → white

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

function lerpColor(
  c1: [number, number, number],
  c2: [number, number, number],
  t: number
): [number, number, number] {
  return [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)]
}

export function colorRamp(t: number): [number, number, number] {
  t = Math.max(0, Math.min(1, t))

  // Deep purple: (0.15, 0.0, 0.3)
  // Navy:        (0.05, 0.05, 0.4)
  // Cyan:        (0.0, 0.9, 0.9)
  // Magenta:     (0.9, 0.1, 0.9)
  // White:       (1.0, 1.0, 1.0)

  if (t < 0.25) {
    return lerpColor([0.15, 0.0, 0.3], [0.05, 0.05, 0.4], t / 0.25)
  } else if (t < 0.55) {
    return lerpColor([0.05, 0.05, 0.4], [0.0, 0.9, 0.9], (t - 0.25) / 0.3)
  } else if (t < 0.80) {
    return lerpColor([0.0, 0.9, 0.9], [0.9, 0.1, 0.9], (t - 0.55) / 0.25)
  } else {
    return lerpColor([0.9, 0.1, 0.9], [1.0, 1.0, 1.0], (t - 0.80) / 0.2)
  }
}
```

**Step 2: Quick console test**

Add a temporary test in `app/page.tsx` or run in browser console:
```ts
import { colorRamp } from '@/lib/colorRamp'
console.log('t=0.00:', colorRamp(0))    // ~[0.15, 0, 0.3] deep purple
console.log('t=0.25:', colorRamp(0.25)) // ~[0.05, 0.05, 0.4] navy
console.log('t=0.50:', colorRamp(0.5))  // ~[0.02, 0.56, 0.56] cyan-ish
console.log('t=0.75:', colorRamp(0.75)) // ~[0.36, 0.54, 0.86] cyan→magenta
console.log('t=1.00:', colorRamp(1.0))  // [1, 1, 1] white
```

**Step 3: Wire colorRamp into TerrainMesh.tsx**

Replace the color computation section in the `useFrame` loop:

```ts
import { colorRamp } from '@/lib/colorRamp'

// Inside useFrame, replace color computation:
const t = (h + 1) / 2 // normalize to 0..1
const fade = Math.pow(1 - normalizedRow, 0.6)
const [r, g, b] = colorRamp(t)

colorArray[idx * 3] = r * fade
colorArray[idx * 3 + 1] = g * fade
colorArray[idx * 3 + 2] = b * fade
```

**Step 4: Verify**

Run: `npm run dev`
Expected: Idle terrain shows full color gradient — peaks are white/magenta, mid-range is cyan, troughs are deep purple. Far rows fade to black.

**Step 5: Commit**

```bash
git add .
git commit -m "feat: add neon color ramp and wire into terrain vertex colors"
```

✓ CHECKPOINT 5 COMPLETE

---

### Task 6: Drop Zone UI

**Files:**
- Create: `components/DropZone.tsx`
- Modify: `components/Visualizer.tsx` (create), `app/page.tsx`

**Step 1: Create `components/Visualizer.tsx` — top-level state owner**

```tsx
'use client'

import { useState, useCallback } from 'react'
import dynamic from 'next/dynamic'
import DropZone from './DropZone'

const Scene = dynamic(() => import('./Scene'), { ssr: false })

export default function Visualizer() {
  const [audioFile, setAudioFile] = useState<File | null>(null)

  const handleFileDrop = useCallback((file: File) => {
    console.log('File dropped:', file.name, file.type, file.size)
    setAudioFile(file)
  }, [])

  const handleNewTrack = useCallback(() => {
    setAudioFile(null)
  }, [])

  return (
    <div className="relative w-screen h-screen bg-black">
      <Scene />
      {!audioFile && <DropZone onFile={handleFileDrop} />}
    </div>
  )
}
```

**Step 2: Create `components/DropZone.tsx`**

```tsx
'use client'

import { useState, useCallback, useRef } from 'react'

interface DropZoneProps {
  onFile: (file: File) => void
}

export default function DropZone({ onFile }: DropZoneProps) {
  const [isDragging, setIsDragging] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) onFile(file)
  }, [onFile])

  const handleClick = useCallback(() => {
    inputRef.current?.click()
  }, [])

  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) onFile(file)
  }, [onFile])

  return (
    <div
      className="absolute inset-0 z-10 flex items-center justify-center cursor-pointer"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={handleClick}
    >
      <input
        ref={inputRef}
        type="file"
        accept="audio/*"
        className="hidden"
        onChange={handleInputChange}
      />
      <div
        className={`
          relative w-72 h-44 flex flex-col items-center justify-center
          border border-cyan-500/30 transition-all duration-300
          ${isDragging ? 'border-cyan-400 shadow-[0_0_30px_rgba(0,255,255,0.3)]' : ''}
        `}
        style={{
          background: isDragging
            ? 'rgba(0, 255, 255, 0.03)'
            : 'rgba(0, 0, 0, 0.6)',
        }}
      >
        {/* Corner brackets */}
        <div className="absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 border-cyan-400" />
        <div className="absolute top-0 right-0 w-4 h-4 border-t-2 border-r-2 border-cyan-400" />
        <div className="absolute bottom-0 left-0 w-4 h-4 border-b-2 border-l-2 border-cyan-400" />
        <div className="absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 border-cyan-400" />

        <p className="font-mono text-xs tracking-[0.25em] text-cyan-400 uppercase mb-2">
          Drop Audio File
        </p>
        <p className="font-mono text-[10px] tracking-[0.15em] text-cyan-700">
          MP3 / M4A / WAV / FLAC
        </p>
      </div>
    </div>
  )
}
```

**Step 3: Update `app/page.tsx` to render Visualizer**

```tsx
'use client'

import dynamic from 'next/dynamic'

const Visualizer = dynamic(() => import('@/components/Visualizer'), { ssr: false })

export default function Home() {
  return <Visualizer />
}
```

**Step 4: Verify**

Run: `npm run dev`
Expected: DropZone overlay renders over the animated terrain. Dragging a file shows cyan glow. Dropping logs filename. Clicking opens file picker.

**Step 5: Commit**

```bash
git add .
git commit -m "feat: add DropZone UI with drag-and-drop and file picker"
```

✓ CHECKPOINT 6 COMPLETE

---

### Task 7: Audio Hook — Load Only

**Files:**
- Create: `hooks/useAudioAnalyser.ts`
- Modify: `components/Visualizer.tsx`

**Step 1: Create `hooks/useAudioAnalyser.ts` — decode only, no playback yet**

```ts
'use client'

import { useRef, useState, useCallback } from 'react'

interface AudioAnalyserState {
  analyser: AnalyserNode | null
  freqData: Uint8Array | null
  isPlaying: boolean
  currentTime: number
  duration: number
  trackName: string
  loadTrack: (file: File) => Promise<void>
  play: () => void
  pause: () => void
  seek: (time: number) => void
  stop: () => void
}

export function useAudioAnalyser(): AudioAnalyserState {
  const audioCtxRef = useRef<AudioContext | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const audioBufferRef = useRef<AudioBuffer | null>(null)
  const sourceRef = useRef<AudioBufferSourceNode | null>(null)
  const startTimeRef = useRef<number>(0)
  const offsetRef = useRef<number>(0)
  const freqDataRef = useRef<Uint8Array | null>(null)

  const [isPlaying, setIsPlaying] = useState(false)
  const [duration, setDuration] = useState(0)
  const [trackName, setTrackName] = useState('')
  const [currentTime, setCurrentTime] = useState(0)

  const getOrCreateContext = useCallback(() => {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioContext()
      const analyser = audioCtxRef.current.createAnalyser()
      analyser.fftSize = 2048
      analyser.smoothingTimeConstant = 0.8
      analyser.connect(audioCtxRef.current.destination)
      analyserRef.current = analyser
      freqDataRef.current = new Uint8Array(analyser.frequencyBinCount)
    }
    return audioCtxRef.current
  }, [])

  const loadTrack = useCallback(async (file: File) => {
    const ctx = getOrCreateContext()
    if (ctx.state === 'suspended') {
      await ctx.resume()
    }

    const arrayBuffer = await file.arrayBuffer()
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer)
    audioBufferRef.current = audioBuffer
    setDuration(audioBuffer.duration)
    setTrackName(file.name.replace(/\.[^/.]+$/, '').toUpperCase())
    offsetRef.current = 0
    setCurrentTime(0)
    console.log('Decoded:', file.name, 'Duration:', audioBuffer.duration.toFixed(1) + 's')
  }, [getOrCreateContext])

  const play = useCallback(() => {
    // Will be implemented in Task 8
  }, [])

  const pause = useCallback(() => {
    // Will be implemented in Task 8
  }, [])

  const seek = useCallback((time: number) => {
    // Will be implemented in Task 10
  }, [])

  const stop = useCallback(() => {
    if (sourceRef.current) {
      try { sourceRef.current.stop() } catch {}
      sourceRef.current.disconnect()
      sourceRef.current = null
    }
    setIsPlaying(false)
    offsetRef.current = 0
    setCurrentTime(0)
  }, [])

  return {
    analyser: analyserRef.current,
    freqData: freqDataRef.current,
    isPlaying,
    currentTime,
    duration,
    trackName,
    loadTrack,
    play,
    pause,
    seek,
    stop,
  }
}
```

**Step 2: Wire into Visualizer.tsx**

Update `Visualizer.tsx` to use the hook:

```tsx
const { loadTrack, duration, trackName } = useAudioAnalyser()

const handleFileDrop = useCallback(async (file: File) => {
  await loadTrack(file)
  setAudioFile(file)
}, [loadTrack])
```

**Step 3: Verify**

Run: `npm run dev`
Drop an mp3 file → console logs decoded duration. Drop an m4a file → same. No errors.

**Step 4: Commit**

```bash
git add .
git commit -m "feat: add useAudioAnalyser hook with file decode support"
```

✓ CHECKPOINT 7 COMPLETE

---

### Task 8: Audio Playback

**Files:**
- Modify: `hooks/useAudioAnalyser.ts`
- Create: `components/Controls.tsx`
- Modify: `components/Visualizer.tsx`

**Step 1: Implement play/pause in `hooks/useAudioAnalyser.ts`**

```ts
const play = useCallback(() => {
  const ctx = audioCtxRef.current
  const buffer = audioBufferRef.current
  const analyser = analyserRef.current
  if (!ctx || !buffer || !analyser) return

  if (ctx.state === 'suspended') ctx.resume()

  // Stop any existing source
  if (sourceRef.current) {
    try { sourceRef.current.stop() } catch {}
    sourceRef.current.disconnect()
  }

  const source = ctx.createBufferSource()
  source.buffer = buffer
  source.connect(analyser)
  source.start(0, offsetRef.current)
  sourceRef.current = source
  startTimeRef.current = ctx.currentTime - offsetRef.current
  setIsPlaying(true)

  source.onended = () => {
    setIsPlaying(false)
    offsetRef.current = 0
    setCurrentTime(0)
  }
}, [])

const pause = useCallback(() => {
  const ctx = audioCtxRef.current
  if (!ctx || !sourceRef.current) return

  offsetRef.current = ctx.currentTime - startTimeRef.current
  try { sourceRef.current.stop() } catch {}
  sourceRef.current.disconnect()
  sourceRef.current = null
  setIsPlaying(false)
}, [])
```

Also add a `getCurrentTime` function and expose it for Controls to poll:

```ts
const getCurrentTime = useCallback(() => {
  const ctx = audioCtxRef.current
  if (!ctx || !isPlaying) return offsetRef.current
  return ctx.currentTime - startTimeRef.current
}, [isPlaying])
```

**Step 2: Create `components/Controls.tsx` — play/pause + track name only**

```tsx
'use client'

interface ControlsProps {
  trackName: string
  isPlaying: boolean
  onPlay: () => void
  onPause: () => void
  onNewTrack: () => void
}

export default function Controls({
  trackName,
  isPlaying,
  onPlay,
  onPause,
  onNewTrack,
}: ControlsProps) {
  return (
    <div className="fixed bottom-0 left-0 right-0 z-20 flex items-center justify-center pb-8">
      <div className="flex items-center gap-6">
        <button
          onClick={isPlaying ? onPause : onPlay}
          className="font-mono text-xs tracking-[0.2em] text-cyan-400 hover:text-white transition-colors uppercase"
        >
          {isPlaying ? 'PAUSE' : 'PLAY'}
        </button>
        <span className="font-mono text-[10px] tracking-[0.2em] text-cyan-600">
          {trackName}
        </span>
        <button
          onClick={onNewTrack}
          className="font-mono text-xs tracking-[0.2em] text-cyan-700 hover:text-cyan-400 transition-colors uppercase"
        >
          NEW TRACK
        </button>
      </div>
    </div>
  )
}
```

**Step 3: Wire Controls into Visualizer.tsx**

Pass play/pause/trackName/isPlaying/onNewTrack props. Show Controls when audioFile is set.

**Step 4: Verify**

Run: `npm run dev`
Drop a track → press PLAY → audio plays through speakers. PAUSE works. No glitches.

**Step 5: Commit**

```bash
git add .
git commit -m "feat: add audio playback with play/pause and Controls UI"
```

✓ CHECKPOINT 8 COMPLETE

---

### Task 9: Live Terrain (FFT → Terrain)

**Files:**
- Modify: `components/TerrainMesh.tsx`
- Modify: `components/Visualizer.tsx`
- Modify: `components/Scene.tsx`

**Step 1: Add log-scale bucketing utility to TerrainMesh.tsx**

```ts
const logBuckets = (freqArray: Uint8Array, numCols: number): number[] => {
  const bins = freqArray.length
  return Array.from({ length: numCols }, (_, i) => {
    const start = Math.floor(Math.pow(i / numCols, 2) * bins)
    const end = Math.floor(Math.pow((i + 1) / numCols, 2) * bins)
    const slice = freqArray.slice(start, Math.max(end, start + 1))
    return slice.reduce((a, b) => a + b, 0) / (slice.length || 1) / 255
  })
}
```

**Step 2: Implement terrain scroll system**

In `TerrainMesh.tsx`, accept `analyser` and `freqData` as props (or via React context). Each frame:
1. If analyser exists and audio is playing: `analyser.getByteFrequencyData(freqData)`
2. Log-bucket the freqData into COLS values
3. Scroll: shift hData rows back by one (use `copyWithin`)
4. Write new front row from bucketed values
5. If no analyser: use idle sine wave
6. Update vertex positions and colors using `colorRamp`

Key: Use `Float32Array.copyWithin` for the row scroll (not allocating new arrays).

**Step 3: Pass analyser/freqData from Visualizer → Scene → TerrainMesh**

Use a React ref or context to pass the analyser node down. The simplest approach: pass `analyserRef` and `freqDataRef` as props through Scene to TerrainMesh.

**Step 4: Verify**

Run: `npm run dev`
Drop a track, play it → terrain reacts to music. Bass = tall bright peaks. Silence = flat. The terrain scrolls toward the camera.

**Step 5: Commit**

```bash
git add .
git commit -m "feat: connect FFT data to terrain with log-scale bucketing and scroll"
```

✓ CHECKPOINT 9 COMPLETE

---

### Task 10: Progress Bar + Seek

**Files:**
- Modify: `components/Controls.tsx`
- Modify: `hooks/useAudioAnalyser.ts`
- Modify: `components/Visualizer.tsx`

**Step 1: Implement seek in useAudioAnalyser**

```ts
const seek = useCallback((time: number) => {
  const ctx = audioCtxRef.current
  const buffer = audioBufferRef.current
  if (!ctx || !buffer) return

  const wasPlaying = !!sourceRef.current
  if (sourceRef.current) {
    try { sourceRef.current.stop() } catch {}
    sourceRef.current.disconnect()
    sourceRef.current = null
  }

  offsetRef.current = Math.max(0, Math.min(time, buffer.duration))
  setCurrentTime(offsetRef.current)

  if (wasPlaying) {
    play()
  }
}, [play])
```

**Step 2: Add progress bar and time display to Controls.tsx**

```tsx
// Add to Controls:
// - Thin 1px progress bar (full width, cyan fill proportional to currentTime/duration)
// - Click handler: seek to clicked position
// - Time display: MM:SS / MM:SS format
```

Format time helper:
```ts
function formatTime(s: number): string {
  const m = Math.floor(s / 60)
  const sec = Math.floor(s % 60)
  return `${m}:${sec.toString().padStart(2, '0')}`
}
```

**Step 3: Poll currentTime using useAnimationFrame in Controls**

Use the `useAnimationFrame` hook to update currentTime display smoothly without re-rendering the entire component tree.

**Step 4: Verify**

Run: `npm run dev`
Progress bar fills in real time. Clicking seeks correctly. Time display stays in sync.

**Step 5: Commit**

```bash
git add .
git commit -m "feat: add scrubable progress bar and time display"
```

✓ CHECKPOINT 10 COMPLETE

---

### Task 11: New Track Flow

**Files:**
- Modify: `components/Visualizer.tsx`
- Modify: `hooks/useAudioAnalyser.ts`

**Step 1: Wire NEW TRACK button**

In `Visualizer.tsx`:
```ts
const handleNewTrack = useCallback(() => {
  stop() // from useAudioAnalyser — stops source, resets state
  setAudioFile(null)
}, [stop])
```

**Step 2: Ensure stop() in hook properly cleans up**

- Stop AudioBufferSourceNode
- Disconnect nodes
- Reset offsetRef, currentTime, isPlaying
- Do NOT close AudioContext (reuse it for next track)
- Clear audioBufferRef

**Step 3: Verify**

Run: `npm run dev`
Full flow: drop → play → NEW TRACK → drop again → play. No stale audio, no memory leaks. Check DevTools Memory tab briefly.

**Step 4: Commit**

```bash
git add .
git commit -m "feat: add new track flow with proper audio cleanup"
```

✓ CHECKPOINT 11 COMPLETE

---

### Task 12: Polish + Deploy

**Files:**
- Audit all components for `'use client'` directives
- Verify: `app/layout.tsx` (server), `app/page.tsx` (client), all components (client)

**Step 1: Audit `'use client'` directives**

Ensure every component using hooks/browser APIs has `'use client'` at the top:
- `components/Visualizer.tsx` ✓
- `components/Scene.tsx` ✓
- `components/TerrainMesh.tsx` ✓
- `components/DropZone.tsx` ✓
- `components/Controls.tsx` ✓
- `hooks/useAudioAnalyser.ts` ✓
- `hooks/useAnimationFrame.ts` ✓
- `lib/colorRamp.ts` — no hooks, no directive needed

**Step 2: Build check**

```bash
npm run build
```

Expected: Zero errors, zero hydration warnings.

**Step 3: Test cross-browser**

- Chrome: primary target
- Firefox: verify WebAudio + R3F work
- Safari: verify m4a decoding works (Safari has native AAC support)

**Step 4: Deploy to Vercel**

```bash
npx vercel --prod
```

Or connect the git repo to Vercel dashboard.

**Step 5: Commit any final fixes**

```bash
git add .
git commit -m "chore: polish and prepare for deployment"
```

✓ CHECKPOINT 12 COMPLETE

---

## Dependency Graph

```
Task 1 (Scaffold)
  └→ Task 2 (Scene)
       └→ Task 3 (Terrain Geo)
            └→ Task 4 (Idle Animation)
                 └→ Task 5 (Color Ramp)
                      └→ Task 6 (Drop Zone) ─────────────┐
                           └→ Task 7 (Audio Load)        │
                                └→ Task 8 (Playback)     │
                                     └→ Task 9 (Live)    │
                                          └→ Task 10 (Seek)
                                               └→ Task 11 (New Track)
                                                    └→ Task 12 (Polish)
```

All tasks are sequential — each builds on the previous. No parallelization possible.
