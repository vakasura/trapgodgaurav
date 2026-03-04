'use client'

import { useState, useCallback } from 'react'
import dynamic from 'next/dynamic'
import DropZone from './DropZone'
import Controls from './Controls'
import { useAudioAnalyser } from '@/hooks/useAudioAnalyser'
import type { VisualizerMode } from './Scene'

const Scene = dynamic(() => import('./Scene'), { ssr: false })

const MODES: { key: VisualizerMode; label: string }[] = [
  { key: 'terrain', label: 'TERRAIN' },
  { key: 'sphere', label: 'SPHERE' },
  { key: 'galaxy', label: 'GALAXY' },
  { key: 'helix', label: 'HELIX' },
  { key: 'city', label: 'CITY' },
]

export default function Visualizer() {
  const [audioFile, setAudioFile] = useState<File | null>(null)
  const [visualizer, setVisualizer] = useState<VisualizerMode>('terrain')
  const audio = useAudioAnalyser()

  const handleFileDrop = useCallback(async (file: File) => {
    await audio.loadTrack(file)
    setAudioFile(file)
    audio.play()
  }, [audio])

  const handleNewTrack = useCallback(() => {
    audio.stop()
    setAudioFile(null)
  }, [audio])

  return (
    <div className="relative w-screen h-screen bg-black">
      <Scene
        analyserRef={audio.analyserRef}
        freqDataRef={audio.freqDataRef}
        waveDataRef={audio.waveDataRef}
        isPlaying={audio.isPlaying}
        visualizer={visualizer}
      />
      {!audioFile && <DropZone onFile={handleFileDrop} />}
      {audioFile && (
        <Controls
          trackName={audio.trackName}
          isPlaying={audio.isPlaying}
          duration={audio.duration}
          getCurrentTime={audio.getCurrentTime}
          onPlay={audio.play}
          onPause={audio.pause}
          onSeek={audio.seek}
          onNewTrack={handleNewTrack}
        />
      )}

      {/* Visualizer mode switcher */}
      <div className="fixed top-4 left-1/2 -translate-x-1/2 flex gap-1 z-50">
        {MODES.map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setVisualizer(key)}
            className={`px-3 py-1 text-[11px] font-mono tracking-widest border transition-all duration-150 ${
              visualizer === key
                ? 'bg-cyan-400/20 text-cyan-300 border-cyan-400/60'
                : 'bg-black/60 text-gray-500 border-gray-700/50 hover:text-cyan-400 hover:border-cyan-400/30'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  )
}
