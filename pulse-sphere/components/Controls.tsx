'use client'

import { useRef, useState } from 'react'
import { useAnimationFrame } from '@/hooks/useAnimationFrame'

interface ControlsProps {
  trackName: string
  isPlaying: boolean
  duration: number
  getCurrentTime: () => number
  onPlay: () => void
  onPause: () => void
  onSeek: (time: number) => void
  onNewTrack: () => void
}

function formatTime(s: number): string {
  const m = Math.floor(s / 60)
  const sec = Math.floor(s % 60)
  return `${m}:${sec.toString().padStart(2, '0')}`
}

export default function Controls({
  trackName,
  isPlaying,
  duration,
  getCurrentTime,
  onPlay,
  onPause,
  onSeek,
  onNewTrack,
}: ControlsProps) {
  const [displayTime, setDisplayTime] = useState(0)
  const progressRef = useRef<HTMLDivElement>(null)

  useAnimationFrame(() => {
    setDisplayTime(getCurrentTime())
  })

  const handleProgressClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const bar = progressRef.current
    if (!bar || duration <= 0) return
    const rect = bar.getBoundingClientRect()
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
    onSeek(ratio * duration)
  }

  const progress = duration > 0 ? displayTime / duration : 0

  return (
    <div className="fixed bottom-0 left-0 right-0 z-20 pb-8 px-8">
      {/* Progress bar */}
      <div
        ref={progressRef}
        className="w-full h-[1px] bg-cyan-900/40 cursor-pointer mb-4 mx-auto max-w-2xl"
        onClick={handleProgressClick}
      >
        <div
          className="h-full bg-cyan-400 transition-none"
          style={{ width: `${progress * 100}%` }}
        />
      </div>

      {/* Controls row */}
      <div className="flex items-center justify-center gap-6">
        <button
          onClick={isPlaying ? onPause : onPlay}
          className="font-mono text-xs tracking-[0.2em] text-cyan-400 hover:text-white transition-colors uppercase"
        >
          {isPlaying ? 'PAUSE' : 'PLAY'}
        </button>

        <span className="font-mono text-[10px] tracking-[0.15em] text-cyan-600">
          {formatTime(displayTime)} / {formatTime(duration)}
        </span>

        <span className="font-mono text-[10px] tracking-[0.2em] text-cyan-600 max-w-48 truncate">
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
