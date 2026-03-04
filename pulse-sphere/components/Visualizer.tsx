'use client'

import { useState, useCallback } from 'react'
import dynamic from 'next/dynamic'
import DropZone from './DropZone'
import Controls from './Controls'
import { useAudioAnalyser } from '@/hooks/useAudioAnalyser'

const Scene = dynamic(() => import('./Scene'), { ssr: false })

export default function Visualizer() {
  const [audioFile, setAudioFile] = useState<File | null>(null)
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
        isPlaying={audio.isPlaying}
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
    </div>
  )
}
