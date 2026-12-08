'use client'

import React, { Suspense, useMemo, useRef } from "react"
import { Canvas, useFrame } from "@react-three/fiber"
import { useGLTF, OrbitControls, Environment, Lightformer } from "@react-three/drei"
import * as THREE from "three"

function BookMesh({ isOpen = false }: { isOpen?: boolean }) {
    const { scene } = useGLTF("/models/book.glb")
    const groupRef = useRef<THREE.Group>(null)

    const { clonedScene, scale, offset } = useMemo(() => {
        const clone = scene.clone(true)
        const box = new THREE.Box3().setFromObject(clone)
        const size = new THREE.Vector3()
        const center = new THREE.Vector3()
        box.getSize(size)
        box.getCenter(center)

        const maxDim = Math.max(size.x, size.y, size.z) || 1
        const normalizedScale = 2.2 / maxDim

        return {
            clonedScene: clone,
            scale: normalizedScale,
            offset: new THREE.Vector3(
                -center.x * normalizedScale,
                -center.y * normalizedScale,
                -center.z * normalizedScale
            ),
        }
    }, [scene])

    useFrame((state, delta) => {
        if (groupRef.current) {
            const t = state.clock.getElapsedTime()
            const wave = Math.sin(t * 2.2)
            const speed = Math.min(1, delta * 6)

            const targetRotX = isOpen ? 0.05 : 0.22
            const targetRotY = isOpen ? 0 : -0.5
            const targetRotZ = isOpen ? 0 : 0.08
            const targetScale = isOpen ? 1.25 : 1

            groupRef.current.rotation.x = THREE.MathUtils.lerp(groupRef.current.rotation.x, targetRotX, speed)
            groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, targetRotY, speed)
            groupRef.current.rotation.z = THREE.MathUtils.lerp(groupRef.current.rotation.z, targetRotZ, speed)

            const nextScale = THREE.MathUtils.lerp(groupRef.current.scale.x, targetScale, speed)
            groupRef.current.scale.setScalar(nextScale)

            groupRef.current.position.y = wave * (isOpen ? 0.03 : 0.07)
            groupRef.current.position.z = wave * (isOpen ? -0.03 : -0.09)
        }
    })

    return (
        <group ref={groupRef} rotation={[0.22, -0.5, 0.08]}>
            <primitive
                object={clonedScene}
                scale={scale}
                position={[offset.x, offset.y, offset.z]}
            />
        </group>
    )
}

function WandMesh() {
    const { scene } = useGLTF("/models/wand.glb")
    const wandRef = useRef<THREE.Group>(null)

    const { clonedScene, scale, offset } = useMemo(() => {
        const clone = scene.clone(true)
        const box = new THREE.Box3().setFromObject(clone)
        const size = new THREE.Vector3()
        const center = new THREE.Vector3()
        box.getSize(size)
        box.getCenter(center)

        const maxDim = Math.max(size.x, size.y, size.z) || 1
        const normalizedScale = 1.6 / maxDim

        return {
            clonedScene: clone,
            scale: normalizedScale,
            offset: new THREE.Vector3(
                -center.x * normalizedScale,
                -center.y * normalizedScale,
                -center.z * normalizedScale
            ),
        }
    }, [scene])

    useFrame((state) => {
        if (wandRef.current) {
            const t = state.clock.getElapsedTime()
            wandRef.current.position.y = Math.sin(t * 2.4 + 1) * 0.14
        }
    })

    return (
        <group ref={wandRef} rotation={[0.35, 0.2, -0.45]}>
            <primitive
                object={clonedScene}
                scale={scale}
                position={[offset.x + 0.1, offset.y, offset.z]}
            />
        </group>
    )
}

useGLTF.preload("/models/book.glb")
useGLTF.preload("/models/wand.glb")

export function BookModel3D({
    className = "",
    isOpen = false,
}: {
    className?: string
    isOpen?: boolean
}) {
    return (
        <div
            className={className}
            title=""
        >
            <Canvas
                camera={{ position: [0, 5, 2], fov: 30 }}
                dpr={[1, 2]}
                gl={{ alpha: true, antialias: true }}
                onCreated={({ gl }) => {
                    gl.setClearColor(new THREE.Color(0x000000), 0)
                }}
            >
                <ambientLight intensity={1.1} />
                <directionalLight position={[4, 6, 5]} intensity={1.6} />
                <directionalLight position={[-4, -2, -3]} intensity={0.6} />

                <Suspense fallback={null}>
                    <BookMesh isOpen={isOpen} />
                    <Environment resolution={128}>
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

                <OrbitControls
                    enableZoom={false}
                    enablePan={false}
                    rotateSpeed={0.8}
                />
            </Canvas>
        </div>
    )
}

export function WandModel3D({ className = "" }: { className?: string }) {
    return (
        <div
            className={className}
            title=""
        >
            <Canvas
                camera={{ position: [0, 0.3, 3.2], fov: 32 }}
                dpr={[1, 2]}
                gl={{ alpha: true, antialias: true }}
                onCreated={({ gl }) => {
                    gl.setClearColor(new THREE.Color(0x000000), 0)
                }}
            >
                <ambientLight intensity={1.1} />
                <directionalLight position={[4, 6, 5]} intensity={1.6} />
                <directionalLight position={[-4, -2, -3]} intensity={0.6} />

                <Suspense fallback={null}>
                    <WandMesh />
                    <Environment resolution={128}>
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

                <OrbitControls
                    enableZoom={false}
                    enablePan={false}
                    rotateSpeed={0.8}
                />
            </Canvas>
        </div>
    )
}
