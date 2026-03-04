'use client'

import { useRef, useState, useCallback, useEffect } from 'react'

export interface AudioAnalyserState {
  analyserRef: React.RefObject<AnalyserNode | null>
  freqDataRef: React.RefObject<Uint8Array | null>
  waveDataRef: React.RefObject<Uint8Array | null>
  isPlaying: boolean
  currentTime: number
  duration: number
  trackName: string
  loadTrack: (file: File) => Promise<void>
  play: () => void
  pause: () => void
  seek: (time: number) => void
  stop: () => void
  getCurrentTime: () => number
}

export function useAudioAnalyser(): AudioAnalyserState {
  const audioCtxRef = useRef<AudioContext | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const audioBufferRef = useRef<AudioBuffer | null>(null)
  const sourceRef = useRef<AudioBufferSourceNode | null>(null)
  const startTimeRef = useRef<number>(0)
  const offsetRef = useRef<number>(0)
  const freqDataRef = useRef<Uint8Array | null>(null)
  const waveDataRef = useRef<Uint8Array | null>(null)
  const isPlayingRef = useRef(false)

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
      waveDataRef.current = new Uint8Array(analyser.fftSize)
    }
    return audioCtxRef.current
  }, [])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (sourceRef.current) {
        try { sourceRef.current.stop() } catch {}
        sourceRef.current.disconnect()
      }
      if (audioCtxRef.current) {
        audioCtxRef.current.close()
      }
    }
  }, [])

  const loadTrack = useCallback(async (file: File) => {
    const ctx = getOrCreateContext()
    if (ctx.state === 'suspended') {
      await ctx.resume()
    }

    // Stop any currently playing source
    if (sourceRef.current) {
      try { sourceRef.current.stop() } catch {}
      sourceRef.current.disconnect()
      sourceRef.current = null
    }

    const arrayBuffer = await file.arrayBuffer()
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer)
    audioBufferRef.current = audioBuffer
    setDuration(audioBuffer.duration)
    setTrackName(file.name.replace(/\.[^/.]+$/, '').toUpperCase())
    offsetRef.current = 0
    setCurrentTime(0)
    setIsPlaying(false)
    isPlayingRef.current = false
  }, [getOrCreateContext])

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
    isPlayingRef.current = true

    source.onended = () => {
      if (isPlayingRef.current) {
        // Track ended naturally
        setIsPlaying(false)
        isPlayingRef.current = false
        offsetRef.current = 0
        setCurrentTime(0)
      }
    }
  }, [])

  const pause = useCallback(() => {
    const ctx = audioCtxRef.current
    if (!ctx || !sourceRef.current) return

    offsetRef.current = ctx.currentTime - startTimeRef.current
    isPlayingRef.current = false
    try { sourceRef.current.stop() } catch {}
    sourceRef.current.disconnect()
    sourceRef.current = null
    setIsPlaying(false)
  }, [])

  const seek = useCallback((time: number) => {
    const buffer = audioBufferRef.current
    if (!buffer) return

    const wasPlaying = isPlayingRef.current
    if (sourceRef.current) {
      isPlayingRef.current = false
      try { sourceRef.current.stop() } catch {}
      sourceRef.current.disconnect()
      sourceRef.current = null
    }

    offsetRef.current = Math.max(0, Math.min(time, buffer.duration))
    setCurrentTime(offsetRef.current)

    if (wasPlaying) {
      // Re-use the play function which will create a new source from offset
      const ctx = audioCtxRef.current
      const analyser = analyserRef.current
      if (!ctx || !analyser) return

      if (ctx.state === 'suspended') ctx.resume()

      const source = ctx.createBufferSource()
      source.buffer = buffer
      source.connect(analyser)
      source.start(0, offsetRef.current)
      sourceRef.current = source
      startTimeRef.current = ctx.currentTime - offsetRef.current
      setIsPlaying(true)
      isPlayingRef.current = true

      source.onended = () => {
        if (isPlayingRef.current) {
          setIsPlaying(false)
          isPlayingRef.current = false
          offsetRef.current = 0
          setCurrentTime(0)
        }
      }
    }
  }, [])

  const stop = useCallback(() => {
    if (sourceRef.current) {
      isPlayingRef.current = false
      try { sourceRef.current.stop() } catch {}
      sourceRef.current.disconnect()
      sourceRef.current = null
    }
    setIsPlaying(false)
    isPlayingRef.current = false
    offsetRef.current = 0
    setCurrentTime(0)
    audioBufferRef.current = null
  }, [])

  const getCurrentTime = useCallback(() => {
    const ctx = audioCtxRef.current
    if (!ctx || !isPlayingRef.current) return offsetRef.current
    return ctx.currentTime - startTimeRef.current
  }, [])

  return {
    analyserRef,
    freqDataRef,
    waveDataRef,
    isPlaying,
    currentTime,
    duration,
    trackName,
    loadTrack,
    play,
    pause,
    seek,
    stop,
    getCurrentTime,
  }
}
