'use client'

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react"
import { Canvas, useFrame } from "@react-three/fiber"
import { useGLTF, Environment, Lightformer } from "@react-three/drei"
import type { MotionValue } from "framer-motion"
import * as THREE from "three"

function useNormalizedModel(path: string, targetSize: number) {
  const { scene } = useGLTF(path)

  return useMemo(() => {
    const clone = scene.clone(true)
    const box = new THREE.Box3().setFromObject(clone)
    const size = new THREE.Vector3()
    const center = new THREE.Vector3()
    box.getSize(size)
    box.getCenter(center)

    const maxDim = Math.max(size.x, size.y, size.z) || 1
    const scale = targetSize / maxDim

    return {
      clonedScene: clone,
      scale,
      offset: new THREE.Vector3(
        -center.x * scale,
        -center.y * scale,
        -center.z * scale
      ),
    }
  }, [scene, targetSize])
}

function BookshelfScrollMesh({
  progress,
  onLoaded,
}: {
  progress: MotionValue<number>
  onLoaded?: () => void
}) {
  const { clonedScene, scale, offset } = useNormalizedModel("/models/bookshelf.glb", 2.35)
  const groupRef = useRef<THREE.Group>(null)
  const notifiedRef = useRef(false)

  useEffect(() => {
    if (notifiedRef.current) return
    const id = requestAnimationFrame(() => {
      if (!notifiedRef.current) {
        notifiedRef.current = true
        onLoaded?.()
      }
    })
    return () => cancelAnimationFrame(id)
  }, [onLoaded])

  useFrame((state, delta) => {
    if (!groupRef.current) return
    const p = THREE.MathUtils.clamp(progress.get(), 0, 1)
    const t = state.clock.getElapsedTime()
    const speed = Math.min(1, delta * 8)

    const targetRotY = THREE.MathUtils.lerp(-1.15, 0.45, p)
    const targetRotX = THREE.MathUtils.lerp(0.28, 0.08, p)
    const targetPosY = THREE.MathUtils.lerp(-0.35, 0.05, p) + Math.sin(t * 1.8) * 0.04
    const targetScale = THREE.MathUtils.lerp(0.82, 1.08, p)

    groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, targetRotY, speed)
    groupRef.current.rotation.x = THREE.MathUtils.lerp(groupRef.current.rotation.x, targetRotX, speed)
    groupRef.current.position.y = THREE.MathUtils.lerp(groupRef.current.position.y, targetPosY, speed)
    const nextScale = THREE.MathUtils.lerp(groupRef.current.scale.x, targetScale, speed)
    groupRef.current.scale.setScalar(nextScale)
  })

  return (
    <group ref={groupRef} rotation={[0.28, -1.15, 0]}>
      <primitive
        object={clonedScene}
        scale={scale}
        position={[offset.x, offset.y, offset.z]}
      />
    </group>
  )
}

function MacbookScrollMesh({
  progress,
  onLoaded,
}: {
  progress: MotionValue<number>
  onLoaded?: () => void
}) {
  const { clonedScene, scale, offset } = useNormalizedModel("/models/macbook.glb", 2.45)
  const groupRef = useRef<THREE.Group>(null)
  const notifiedRef = useRef(false)

  useEffect(() => {
    if (notifiedRef.current) return
    const id = requestAnimationFrame(() => {
      if (!notifiedRef.current) {
        notifiedRef.current = true
        onLoaded?.()
      }
    })
    return () => cancelAnimationFrame(id)
  }, [onLoaded])

  useFrame((state, delta) => {
    if (!groupRef.current) return
    const p = THREE.MathUtils.clamp(progress.get(), 0, 1)
    const t = state.clock.getElapsedTime()
    const speed = Math.min(1, delta * 8)

    const targetRotY = THREE.MathUtils.lerp(1.15, -0.38, p)
    const targetRotX = THREE.MathUtils.lerp(0.32, 0.14, p)
    const targetPosY = THREE.MathUtils.lerp(-0.3, 0.06, p) + Math.sin(t * 2.0 + 1.2) * 0.04
    const targetScale = THREE.MathUtils.lerp(0.82, 1.1, p)

    groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, targetRotY, speed)
    groupRef.current.rotation.x = THREE.MathUtils.lerp(groupRef.current.rotation.x, targetRotX, speed)
    groupRef.current.position.y = THREE.MathUtils.lerp(groupRef.current.position.y, targetPosY, speed)
    const nextScale = THREE.MathUtils.lerp(groupRef.current.scale.x, targetScale, speed)
    groupRef.current.scale.setScalar(nextScale)
  })

  return (
    <group ref={groupRef} rotation={[0.32, 1.15, 0]}>
      <primitive
        object={clonedScene}
        scale={scale}
        position={[offset.x, offset.y, offset.z]}
      />
    </group>
  )
}

useGLTF.preload("/models/bookshelf.glb")
useGLTF.preload("/models/macbook.glb")

export function ScrollDrivenModelCanvas({
  model,
  progress,
  className = "",
  onLoaded,
}: {
  model: "bookshelf" | "macbook"
  progress: MotionValue<number>
  className?: string
  onLoaded?: () => void
}) {
  return (
    <div className={className}>
      <Canvas
        camera={{ position: [0, 0.7, 4.4], fov: 32 }}
        dpr={[1, 1.5]}
        gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}
        onCreated={({ gl }) => {
          gl.setClearColor(new THREE.Color(0x000000), 0)
        }}
      >
        <ambientLight intensity={1.2} />
        <directionalLight position={[4, 6, 5]} intensity={1.7} />
        <directionalLight position={[-4, 2, -3]} intensity={0.7} />

        <Suspense fallback={null}>
          {model === "bookshelf" ? (
            <BookshelfScrollMesh progress={progress} onLoaded={onLoaded} />
          ) : (
            <MacbookScrollMesh progress={progress} onLoaded={onLoaded} />
          )}
          <Environment resolution={64}>
            <Lightformer
              intensity={2}
              color="#ffffff"
              position={[2, 3, 4]}
              scale={[10, 4, 1]}
            />
            <Lightformer
              intensity={1.5}
              color="#e0e7ff"
              position={[-3, 1, 2]}
              scale={[8, 4, 1]}
            />
          </Environment>
        </Suspense>
      </Canvas>
    </div>
  )
}
