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
          background: isDragging ? 'rgba(0, 255, 255, 0.03)' : 'rgba(0, 0, 0, 0.6)',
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
