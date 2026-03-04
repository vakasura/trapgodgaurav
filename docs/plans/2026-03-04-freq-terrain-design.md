# FREQ.TERRAIN — 3D Music Visualizer Design

## Overview
Next.js web app rendering real-time 3D frequency terrain visualization driven by local audio files. User drops a track (m4a, mp3, wav, flac), terrain comes alive — scrolling 3D mesh flowing toward camera, colored by amplitude using neon heat-map palette on pure black background.

## Tech Stack
- Next.js 14 (App Router), Three.js + @react-three/fiber + @react-three/drei
- Web Audio API (AnalyserNode FFT), Tailwind CSS, Vercel deployment

## Architecture
- Audio Pipeline: File Drop → FileReader → ArrayBuffer → decodeAudioData → AudioBufferSourceNode → AnalyserNode → destination
- Terrain: PlaneGeometry(64×100) on XZ plane, scrolling height data from FFT, vertex colors via neon color ramp
- Scene: Black background, fog, PerspectiveCamera at [0, 11, 21], wireframe + solid fill dual pass

## Color Ramp
0.00–0.25: Deep purple → navy | 0.25–0.55: Navy → cyan | 0.55–0.80: Cyan → magenta | 0.80–1.00: Magenta → white

## Components
- Visualizer.tsx: Top-level client component, owns audio state
- DropZone.tsx: File drag-and-drop UI overlay
- TerrainMesh.tsx: R3F mesh, reads freq data, updates geometry
- Scene.tsx: R3F Canvas wrapper with camera, fog
- Controls.tsx: Play/pause, progress bar, track name

## 12-Checkpoint Build Sequence
See full PRD for detailed checkpoint specifications.
