'use client'

import React, { useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

interface LazyImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  src: string
  fallbackSrc?: string
  rootMargin?: string
}

/**
 * Lazy-loaded image with IntersectionObserver, async decoding,
 * smooth fade-in on load, and automatic fallback on error.
 */
export function LazyImage({
  src,
  fallbackSrc = "/cover.png",
  rootMargin = "200px 0px",
  alt = "",
  className,
  onLoad,
  onError,
  ...props
}: LazyImageProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [inView, setInView] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [currentSrc, setCurrentSrc] = useState(src)

  useEffect(() => {
    setCurrentSrc(src)
    setLoaded(false)
  }, [src])

  useEffect(() => {
    const el = containerRef.current
    if (!el || inView) return

    if (typeof IntersectionObserver === "undefined") {
      setInView(true)
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setInView(true)
          observer.disconnect()
        }
      },
      { rootMargin }
    )

    observer.observe(el)
    return () => observer.disconnect()
  }, [inView, rootMargin])

  return (
    <div ref={containerRef} className="relative w-full h-full overflow-hidden">
      {!loaded && (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[#e9e9ef] animate-pulse"
        />
      )}
      {inView && (
        <img
          src={currentSrc}
          alt={alt}
          loading="lazy"
          decoding="async"
          onLoad={(e) => {
            setLoaded(true)
            onLoad?.(e)
          }}
          onError={(e) => {
            if (currentSrc !== fallbackSrc) {
              setCurrentSrc(fallbackSrc)
            } else {
              setLoaded(true)
            }
            onError?.(e)
          }}
          className={cn(
            "transition-opacity duration-300",
            loaded ? "opacity-100" : "opacity-0",
            className
          )}
          {...props}
        />
      )}
    </div>
  )
}
