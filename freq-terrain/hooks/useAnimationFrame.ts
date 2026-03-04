'use client'

import { useRef, useEffect } from 'react'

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
