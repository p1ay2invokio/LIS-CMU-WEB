'use client'

import React, { useState, useEffect, useRef, useCallback } from "react"
import { useParams } from "next/navigation"
import Webcam from "react-webcam"
import { socket } from "@/app/socket"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select"
import { Toaster } from "@/components/ui/sonner"
import { Spinner } from "@/components/ui/spinner"
import {
    Trace,
    TraceLine,
    TraceIcon,
    TraceTitle,
    TraceDescription,
    TraceCollapsible,
    TraceCollapsibleTrigger,
    TraceCollapsibleContent,
} from "@/components/ui/trace"
import { toast } from "sonner"
import {
    Camera as CameraIcon,
    BookImage,
    SwitchCamera,
    RefreshCw,
    CheckCircle2,
    Send,
    Trash2,
    AlertCircle,
    Check,
    ArrowRight,
    Sparkles,
    Info,
    ZoomIn,
    X,
    Clock,
    Barcode,
    Loader2,
} from "lucide-react"
import { motion, AnimatePresence } from "framer-motion"
import { PlayBook } from "@/class/playbook.class"
import { Input } from "@/components/ui/input"
import { detectBarcodeFromVideo } from "@/lib/barcode-scanner"
import { cn } from "@/lib/utils"

interface ImageMeta {
    size: string
    sizeInBytes: number
    resolution?: string
}

const CameraPage = () => {
    const params = useParams()
    const rawSessionId = params?.sessionId
    const sessionId = typeof rawSessionId === "string" ? rawSessionId : Array.isArray(rawSessionId) ? rawSessionId[0] : ""

    const [isMounted, setIsMounted] = useState<boolean>(false)
    const [activeTab, setActiveTab] = useState<string>("camera")
    const [isConnected, setIsConnected] = useState<boolean>(false)

    // Shared Camera Controls
    const [facingMode, setFacingMode] = useState<"environment" | "user">("environment")
    const [cameraReady, setCameraReady] = useState<boolean>(false)
    const [coverCameraReady, setCoverCameraReady] = useState<boolean>(false)
    const [cameraError, setCameraError] = useState<string | null>(null)

    // Step 1: AI Data Image (Required)
    const webcamRef = useRef<Webcam>(null)
    const [capturedImage, setCapturedImage] = useState<string | null>(null)
    const [capturedFile, setCapturedFile] = useState<File | null>(null)
    const [capturedInfo, setCapturedInfo] = useState<ImageMeta | null>(null)

    // Step 2: Cover Image (Optional - stored on Server, NOT sent to AI)
    const coverWebcamRef = useRef<Webcam>(null)
    const [coverImage, setCoverImage] = useState<string | null>(null)
    const [coverFile, setCoverFile] = useState<File | null>(null)
    const [coverInfo, setCoverInfo] = useState<ImageMeta | null>(null)

    // Step 3: Barcode (Optional - stored locally in page state, NOT emitted realtime via socket)
    const barcodeWebcamRef = useRef<Webcam>(null)
    const barcodePhotoInputRef = useRef<HTMLInputElement>(null)
    const [scannedBarcode, setScannedBarcode] = useState<string>("")
    const [isBarcodeScannerPaused, setIsBarcodeScannerPaused] = useState<boolean>(false)
    const [isScanningBarcodePhoto, setIsScanningBarcodePhoto] = useState<boolean>(false)

    // Unified Submission State
    const [isSending, setIsSending] = useState<boolean>(false)
    const [thinkingStep, setThinkingStep] = useState<"uploading" | "received" | "analyzing" | "extracting" | null>(null)
    const [thinkingMessage, setThinkingMessage] = useState<string>("")
    const [thinkingModel, setThinkingModel] = useState<string>("")
    const [isSuccess, setIsSuccess] = useState<boolean>(false)
    const [lastSentSummary, setLastSentSummary] = useState<{
        aiImage: string | null
        coverImage: string | null
        barcode: string
    } | null>(null)

    // Lightbox Zoom State
    const [enlargedImage, setEnlargedImage] = useState<string | null>(null)
    const [zoomScale, setZoomScale] = useState<number>(1)

    // Preferences in localStorage
    const FACING_MODE_STORAGE_KEY = "camera_preferred_facing_mode"
    const MODEL_STORAGE_KEY = "camera_preferred_ai_model"

    const AI_MODEL_OPTIONS = [
        { value: "gemini-3.5-flash-lite", label: "gemini-3.5-flash-lite (Default)" },
    ]
    const [selectedModel, setSelectedModel] = useState<string>("gemini-3.5-flash-lite")

    useEffect(() => {
        try {
            const savedFacing = localStorage.getItem(FACING_MODE_STORAGE_KEY)
            if (savedFacing === "environment" || savedFacing === "user") {
                setFacingMode(savedFacing)
            }
            const savedModel = localStorage.getItem(MODEL_STORAGE_KEY)
            if (savedModel && AI_MODEL_OPTIONS.some((m) => m.value === savedModel)) {
                setSelectedModel(savedModel)
            }
        } catch (e) {
            console.error("Failed to restore preferences from localStorage:", e)
        }
        setIsMounted(true)
    }, [])

    const handleModelChange = (val: string | null) => {
        if (!val) return
        setSelectedModel(val)
        try {
            localStorage.setItem(MODEL_STORAGE_KEY, val)
        } catch (e) {
            console.error("Failed to save model preference to localStorage:", e)
        }
    }

    // Socket Connection & Room Joining (เพื่อเช็คสถานะเชื่อมต่อกับคอมพิวเตอร์และรับสถานะ AI Thinking)
    useEffect(() => {
        if (!sessionId) return

        const onConnect = () => {
            socket.emit("phone-join-room", sessionId)
        }

        const onJoinSuccess = (room: string) => {
            setIsConnected(true)
            toast.success(`เชื่อมต่อ Session ${room}`, { position: "bottom-right" })
        }

        const onDisconnect = () => {
            setIsConnected(false)
        }

        const onAiThinking = (payload: any) => {
            const step = payload?.step || "analyzing"
            const modelName = payload?.model || ""
            setThinkingStep(step)
            setThinkingMessage("Thinking...")
            if (modelName) {
                setThinkingModel(modelName)
            }
        }

        socket.on("connect", onConnect)
        socket.on("phone-join-room:success", onJoinSuccess)
        socket.on("disconnect", onDisconnect)
        socket.on("ai:thinking", onAiThinking)

        if (!socket.connected) {
            socket.connect()
        } else {
            socket.emit("phone-join-room", sessionId)
        }

        return () => {
            socket.off("connect", onConnect)
            socket.off("phone-join-room:success", onJoinSuccess)
            socket.off("disconnect", onDisconnect)
            socket.off("ai:thinking", onAiThinking)
            socket.disconnect()
        }
    }, [sessionId])

    // เก็บเลขบาร์โค้ดที่อ่านได้ไว้ใน State ของหน้าเว็บเท่านั้น (ไม่ยิง Socket Realtime)
    const saveBarcodeLocally = useCallback((rawCode: string) => {
        const cleaned = rawCode.trim().slice(0, 20)
        if (!cleaned) return

        setScannedBarcode(cleaned)
        setIsBarcodeScannerPaused(true)

        if (typeof navigator !== "undefined" && navigator.vibrate) {
            navigator.vibrate(70)
        }

        toast.success(`เก็บเลขบาร์โค้ด "${cleaned}" เรียบร้อยแล้ว`)
    }, [])

    // ลูปสแกนบาร์โค้ดอัตโนมัติขณะเปิดแท็บ "barcode" และยังไม่ได้พักการสแกน
    useEffect(() => {
        if (!isMounted || activeTab !== "barcode" || isSuccess || isBarcodeScannerPaused) return

        let active = true
        const timer = setInterval(async () => {
            if (!active) return
            const video = barcodeWebcamRef.current?.video
            if (!video) return
            const detected = await detectBarcodeFromVideo(video)
            if (detected && active) {
                saveBarcodeLocally(detected)
            }
        }, 160)

        return () => {
            active = false
            clearInterval(timer)
        }
    }, [isMounted, activeTab, isSuccess, isBarcodeScannerPaused, saveBarcodeLocally])

    // กรณีกล้องส่องสดโฟกัสยาก (เช่น iOS Safari) ถ่ายรูปบาร์โค้ดให้ระบบอ่านค่ากลับมาเก็บไว้ในหน้าเว็บเท่านั้น (localOnly = true)
    const handleBarcodePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (!file) return
        if (barcodePhotoInputRef.current) {
            barcodePhotoInputRef.current.value = ""
        }

        try {
            setIsScanningBarcodePhoto(true)
            const pb = new PlayBook()
            const res = await pb.scanBarcodeImage(file, undefined, undefined, true)
            if (res?.barcode) {
                const code = String(res.barcode).trim().slice(0, 20)
                saveBarcodeLocally(code)
            } else {
                toast.error("ไม่พบบาร์โค้ดในภาพ กรุณาถ่ายใหม่อีกครั้ง")
            }
        } catch (err: any) {
            toast.error(err?.response?.data?.message || "ไม่สามารถอ่านบาร์โค้ดจากรูปภาพได้")
        } finally {
            setIsScanningBarcodePhoto(false)
        }
    }

    const dataURLtoFile = (dataurl: string, filename: string): File => {
        const arr = dataurl.split(",")
        const mimeMatch = arr[0].match(/:(.*?);/)
        const mime = mimeMatch ? mimeMatch[1] : "image/jpeg"
        const bstr = atob(arr[1])
        let n = bstr.length
        const u8arr = new Uint8Array(n)
        while (n--) {
            u8arr[n] = bstr.charCodeAt(n)
        }
        return new File([u8arr], filename, { type: mime })
    }

    const formatBytes = (bytes: number): string => {
        const sizeInMB = bytes / (1024 * 1024)
        return sizeInMB >= 1 ? `${sizeInMB.toFixed(2)} MB` : `${(bytes / 1024).toFixed(1)} KB`
    }

    // Helper ถ่ายภาพจาก Webcam Ref ที่ระบุ (รองรับการย่อขนาดเฉพาะจุดที่ต้องการ)
    const captureFromWebcam = useCallback(
        (
            ref: React.RefObject<Webcam | null>,
            prefix: string,
            options?: { maxDimension?: number; quality?: number }
        ) => {
            if (!ref.current) return null

            let imageSrc: string | null = null
            const video = ref.current.video
            const maxDimension = options?.maxDimension
            const quality = options?.quality ?? 0.94

            if (video && video.videoWidth > 0 && video.videoHeight > 0) {
                try {
                    let targetWidth = video.videoWidth
                    let targetHeight = video.videoHeight

                    if (maxDimension && maxDimension > 0) {
                        const longestSide = Math.max(targetWidth, targetHeight)
                        if (longestSide > maxDimension) {
                            const scale = maxDimension / longestSide
                            targetWidth = Math.round(targetWidth * scale)
                            targetHeight = Math.round(targetHeight * scale)
                        }
                    }

                    const canvas = document.createElement("canvas")
                    canvas.width = targetWidth
                    canvas.height = targetHeight
                    const ctx = canvas.getContext("2d")
                    if (ctx) {
                        if (facingMode === "user") {
                            ctx.translate(canvas.width, 0)
                            ctx.scale(-1, 1)
                        }
                        ctx.imageSmoothingEnabled = true
                        ctx.imageSmoothingQuality = "high"
                        ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
                        imageSrc = canvas.toDataURL("image/jpeg", quality)
                    }
                } catch (e) {
                    console.error("Direct canvas draw failed, using fallback:", e)
                }
            }

            if (!imageSrc) {
                imageSrc = ref.current.getScreenshot()
            }

            if (!imageSrc) return null

            const file = dataURLtoFile(imageSrc, `${prefix}_${Date.now()}.jpg`)
            const formattedSize = formatBytes(file.size)

            return { imageSrc, file, formattedSize }
        },
        [facingMode]
    )

    // แท็บ 1: ถ่ายภาพข้อมูลบรรณานุกรมสำหรับให้ AI วิเคราะห์ (เก็บไว้ในหน้าเว็บก่อน)
    const captureAiDataPhoto = useCallback(() => {
        const res = captureFromWebcam(webcamRef, "book_info")
        if (!res) {
            toast.error("ไม่สามารถจับภาพได้ กรุณาลองใหม่อีกครั้ง")
            return
        }

        const img = new Image()
        img.onload = () => {
            setCapturedInfo({
                size: res.formattedSize,
                sizeInBytes: res.file.size,
                resolution: `${img.naturalWidth} × ${img.naturalHeight} px`,
            })
        }
        img.src = res.imageSrc

        setCapturedImage(res.imageSrc)
        setCapturedFile(res.file)
        toast.success(`เก็บภาพข้อมูลสำหรับ AI แล้ว (${res.formattedSize})`)
    }, [captureFromWebcam])

    // แท็บ 2: ถ่ายภาพหน้าปกหนังสือสำหรับแสดงผลและเก็บลง Server (ไม่ส่งเข้า AI, ย่อขนาดให้เหมาะกับการ์ด)
    const captureCoverPhoto = useCallback(() => {
        const res = captureFromWebcam(coverWebcamRef, "book_cover", {
            maxDimension: 900,
            quality: 0.82,
        })
        if (!res) {
            toast.error("ไม่สามารถจับภาพหน้าปกได้ กรุณาลองใหม่อีกครั้ง")
            return
        }

        const img = new Image()
        img.onload = () => {
            setCoverInfo({
                size: res.formattedSize,
                sizeInBytes: res.file.size,
                resolution: `${img.naturalWidth} × ${img.naturalHeight} px`,
            })
        }
        img.src = res.imageSrc

        setCoverImage(res.imageSrc)
        setCoverFile(res.file)
        toast.success(`เก็บภาพหน้าปกหนังสือแล้ว (${res.formattedSize})`)
    }, [captureFromWebcam])

    const toggleFacingMode = () => {
        setCameraReady(false)
        setCoverCameraReady(false)
        setFacingMode((prev) => {
            const next = prev === "environment" ? "user" : "environment"
            try {
                localStorage.setItem(FACING_MODE_STORAGE_KEY, next)
            } catch (e) {
                console.error("Failed to save camera facing preference:", e)
            }
            return next
        })
    }

    const retakeAiPhoto = () => {
        setCapturedImage(null)
        setCapturedFile(null)
        setCapturedInfo(null)
    }

    const clearCoverPhoto = () => {
        setCoverImage(null)
        setCoverFile(null)
        setCoverInfo(null)
    }

    // แท็บ 3: ส่งข้อมูลทั้งหมดพร้อมกันในครั้งเดียวไปให้ AI วิเคราะห์ + แนบปกและบาร์โค้ดไปเด้ง Modal ที่คอมพิวเตอร์
    const handleSendAllToAI = async () => {
        if (!capturedImage) {
            toast.error("กรุณาถ่ายรูปข้อมูลหนังสือในแท็บแรกก่อนส่งให้ AI วิเคราะห์")
            setActiveTab("camera")
            return
        }

        setIsSending(true)
        setThinkingStep("uploading")
        setThinkingMessage("Thinking...")
        setThinkingModel(selectedModel)

        try {
            const aiFile = capturedFile || dataURLtoFile(capturedImage, `book_info_${Date.now()}.jpg`)
            const optionalCoverFile =
                coverFile || (coverImage ? dataURLtoFile(coverImage, `book_cover_${Date.now()}.jpg`) : null)
            const optionalBarcode = scannedBarcode.trim()

            const pb = new PlayBook()
            await pb.uploadImageToAI(aiFile, sessionId, selectedModel, {
                coverFile: optionalCoverFile,
                barcode: optionalBarcode || undefined,
            })

            setIsSending(false)
            setThinkingStep(null)
            setLastSentSummary({
                aiImage: capturedImage,
                coverImage,
                barcode: optionalBarcode,
            })
            setIsSuccess(true)
            toast.success("วิเคราะห์เสร็จสิ้น! ส่งข้อมูล รูปปก และบาร์โค้ดไปยังหน้าจอคอมพิวเตอร์แล้ว")
        } catch (err: any) {
            console.error("Upload batch to AI error:", err)
            setIsSending(false)
            setThinkingStep(null)
            const errorMsg = err?.response?.data?.message || err?.message || "เกิดข้อผิดพลาดในการส่งข้อมูล"
            toast.error(`ส่งข้อมูลไม่สำเร็จ: ${errorMsg}`)
        }
    }

    const handleResetAll = () => {
        setIsSuccess(false)
        setCapturedImage(null)
        setCapturedFile(null)
        setCapturedInfo(null)
        setCoverImage(null)
        setCoverFile(null)
        setCoverInfo(null)
        setScannedBarcode("")
        setIsBarcodeScannerPaused(false)
        setLastSentSummary(null)
        setActiveTab("camera")
    }

    const applyContinuousFocus = (stream: MediaStream) => {
        try {
            const track = stream.getVideoTracks()[0]
            const capabilities: any = track.getCapabilities?.() || {}
            if (capabilities.focusMode?.includes("continuous")) {
                track.applyConstraints({
                    advanced: [{ focusMode: "continuous" }],
                } as any).catch(() => {})
            }
        } catch {
            // ignore
        }
    }

    if (!isMounted) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-100 dark:bg-zinc-950 font-[k-regular]">
                <div className="flex flex-col items-center gap-3">
                    <div className="w-8 h-8 border-4 border-purple-600 border-t-transparent rounded-full animate-spin" />
                    <p className="text-gray-500 text-sm">กำลังโหลดหน้ากล้อง...</p>
                </div>
            </div>
        )
    }

    const completedCount =
        (capturedImage ? 1 : 0) + (coverImage ? 1 : 0) + (scannedBarcode.trim() ? 1 : 0)

    return (
        <div className="min-h-screen bg-gradient-to-b from-slate-100 to-slate-200 dark:from-zinc-950 dark:to-zinc-900 text-foreground font-[k-regular] p-4 flex flex-col items-center justify-start pb-12">
            <Toaster position="top-center" richColors />

            <div className="w-full max-w-md mx-auto space-y-4">
                {/* คำแนะนำการเตรียมข้อมูลครบ 3 ขั้นตอน */}
                {!isSuccess && (
                    <div className="rounded-2xl bg-white/90 dark:bg-zinc-900/90 border border-slate-200 dark:border-zinc-800 px-3.5 py-2.5 shadow-2xs flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                            <Sparkles className="size-4 text-purple-600 shrink-0" />
                            <span className="font-[k-regular] text-slate-700 dark:text-zinc-300 truncate">
                                แนะนำให้มีครบทั้ง 3 อย่าง (หน้าปกและบาร์โค้ดไม่บังคับ)
                            </span>
                        </div>
                        <span
                            className={cn(
                                "px-2 py-0.5 rounded-full text-[11px] font-[k-medium] shrink-0",
                                completedCount === 3
                                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                                    : "bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400"
                            )}
                        >
                            {completedCount}/3
                        </span>
                    </div>
                )}

                {/* AI Thinking Trace ขณะกำลังส่งชุดข้อมูลให้ AI วิเคราะห์ */}
                {isSending && (
                    <Card className="rounded-2xl border bg-card p-4 shadow-sm font-[k-regular]">
                        <CardContent className="p-0 font-[k-regular]">
                            <Trace className="font-[k-regular]">
                                <TraceCollapsible defaultOpen>
                                    <TraceCollapsibleTrigger className="font-[k-medium]">
                                        <TraceLine status="running" className="font-[k-medium]">
                                            <TraceIcon>
                                                <Spinner />
                                            </TraceIcon>
                                            <TraceTitle className="font-[k-medium]">
                                                {thinkingMessage || "Thinking..."}
                                            </TraceTitle>
                                            {thinkingModel && (
                                                <TraceDescription className="font-[k-light]">{thinkingModel}</TraceDescription>
                                            )}
                                        </TraceLine>
                                    </TraceCollapsibleTrigger>
                                    <TraceCollapsibleContent className="font-[k-regular]">
                                        <Trace className="font-[k-regular]">
                                            <TraceLine
                                                status={
                                                    thinkingStep === "uploading" || thinkingStep === "received"
                                                        ? "running"
                                                        : undefined
                                                }
                                                className="font-[k-regular]"
                                            >
                                                <TraceIcon>
                                                    {thinkingStep === "uploading" || thinkingStep === "received" ? (
                                                        <Spinner />
                                                    ) : (
                                                        <Check className="text-emerald-500" />
                                                    )}
                                                </TraceIcon>
                                                <TraceTitle className="font-[k-regular]">
                                                    อัปโหลดรูปข้อมูล หน้าปก และบาร์โค้ด
                                                </TraceTitle>
                                            </TraceLine>

                                            <TraceLine
                                                status={
                                                    thinkingStep === "analyzing"
                                                        ? "running"
                                                        : thinkingStep === "extracting"
                                                            ? undefined
                                                            : "pending"
                                                }
                                                className="font-[k-regular]"
                                            >
                                                <TraceIcon>
                                                    {thinkingStep === "analyzing" ? (
                                                        <Spinner />
                                                    ) : thinkingStep === "extracting" ? (
                                                        <Check className="text-emerald-500" />
                                                    ) : (
                                                        <Clock />
                                                    )}
                                                </TraceIcon>
                                                <TraceTitle className="font-[k-regular]">AI กำลังวิเคราะห์ข้อมูลหนังสือ</TraceTitle>
                                                {thinkingModel && (
                                                    <TraceDescription className="font-[k-light]">{thinkingModel}</TraceDescription>
                                                )}
                                            </TraceLine>

                                            <TraceLine
                                                status={thinkingStep === "extracting" ? "running" : "pending"}
                                                className="font-[k-regular]"
                                            >
                                                <TraceIcon>
                                                    {thinkingStep === "extracting" ? (
                                                        <Spinner />
                                                    ) : (
                                                        <Clock />
                                                    )}
                                                </TraceIcon>
                                                <TraceTitle className="font-[k-regular]">ส่งเข้า Modal บนคอมพิวเตอร์</TraceTitle>
                                            </TraceLine>
                                        </Trace>
                                    </TraceCollapsibleContent>
                                </TraceCollapsible>
                            </Trace>
                        </CardContent>
                    </Card>
                )}

                {/* Success View */}
                {isSuccess ? (
                    <Card className="rounded-2xl border-emerald-200 dark:border-emerald-900 bg-emerald-50/50 dark:bg-emerald-950/20 shadow-sm p-6 text-center">
                        <CardContent className="p-0 flex flex-col items-center gap-4">
                            <div className="w-14 h-14 rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                                <CheckCircle2 className="size-8" />
                            </div>

                            <div className="space-y-1">
                                <h2 className="font-[k-semi-bold] text-lg text-emerald-800 dark:text-emerald-200">
                                    ส่งชุดข้อมูลสำเร็จแล้ว!
                                </h2>
                                <p className="font-[k-regular] text-xs text-muted-foreground">
                                    เปิดหน้าต่าง Modal บนคอมพิวเตอร์ ({sessionId}) พร้อมข้อมูลหนังสือเรียบร้อยแล้ว
                                </p>
                            </div>

                            {/* สรุปรูปที่ส่งไป */}
                            <div className="grid grid-cols-2 gap-3 w-full">
                                {lastSentSummary?.aiImage && (
                                    <div
                                        onClick={() => {
                                            setEnlargedImage(lastSentSummary.aiImage)
                                            setZoomScale(1)
                                        }}
                                        className="rounded-xl border bg-white dark:bg-zinc-900 p-2 cursor-pointer"
                                    >
                                        <div className="aspect-[3/4] rounded-lg overflow-hidden bg-black/5 mb-1.5">
                                            <img
                                                src={lastSentSummary.aiImage}
                                                alt="AI Info"
                                                className="w-full h-full object-cover"
                                            />
                                        </div>
                                        <span className="text-[11px] font-[k-medium] text-foreground block">
                                            ภาพข้อมูล AI ✓
                                        </span>
                                    </div>
                                )}

                                <div
                                    onClick={() => {
                                        if (lastSentSummary?.coverImage) {
                                            setEnlargedImage(lastSentSummary.coverImage)
                                            setZoomScale(1)
                                        }
                                    }}
                                    className={cn(
                                        "rounded-xl border bg-white dark:bg-zinc-900 p-2 flex flex-col justify-between",
                                        lastSentSummary?.coverImage && "cursor-pointer"
                                    )}
                                >
                                    {lastSentSummary?.coverImage ? (
                                        <>
                                            <div className="aspect-[3/4] rounded-lg overflow-hidden bg-black/5 mb-1.5">
                                                <img
                                                    src={lastSentSummary.coverImage}
                                                    alt="Book Cover"
                                                    className="w-full h-full object-cover"
                                                />
                                            </div>
                                            <span className="text-[11px] font-[k-medium] text-emerald-700 dark:text-emerald-400 block">
                                                ภาพหน้าปก ✓
                                            </span>
                                        </>
                                    ) : (
                                        <div className="my-auto py-6 text-center text-muted-foreground">
                                            <BookImage className="size-6 mx-auto mb-1 opacity-50" />
                                            <span className="text-[11px] font-[k-light]">ไม่ได้แนบหน้าปก</span>
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div className="w-full rounded-xl bg-white dark:bg-zinc-900 border px-3.5 py-2.5 flex items-center justify-between text-xs">
                                <span className="text-muted-foreground">บาร์โค้ดตัวเล่ม:</span>
                                <span className="font-mono font-semibold text-foreground">
                                    {lastSentSummary?.barcode || "ไม่ได้ระบุ"}
                                </span>
                            </div>

                            <div className="pt-1 w-full">
                                <Button
                                    onClick={handleResetAll}
                                    className="w-full bg-purple-600 hover:bg-purple-700 text-white font-[k-medium] rounded-xl h-11 shadow-sm gap-2 cursor-pointer"
                                >
                                    <RefreshCw className="size-4" />
                                    ทำรายการเล่มถัดไป
                                </Button>
                            </div>
                        </CardContent>
                    </Card>
                ) : (
                    /* Main Card with 3 Unified Steps */
                    <Card className="rounded-2xl shadow-sm border border-slate-200 dark:border-zinc-800 overflow-hidden bg-white dark:bg-zinc-900">
                        <CardContent className="p-4 sm:p-5">
                            <Tabs
                                value={activeTab}
                                onValueChange={(val) => setActiveTab(val as string)}
                                className="w-full"
                            >
                                {/* 3-Step Tab Header */}
                                <TabsList className="grid grid-cols-3 w-full h-11 p-1 bg-slate-100 dark:bg-zinc-800 rounded-xl mb-4">
                                    <TabsTrigger
                                        value="camera"
                                        disabled={isSending}
                                        className="rounded-lg text-[11px] sm:text-xs font-[k-medium] flex items-center justify-center gap-1 data-[state=active]:bg-white dark:data-[state=active]:bg-zinc-900 data-[state=active]:shadow-sm data-[state=active]:text-purple-600 dark:data-[state=active]:text-purple-400"
                                    >
                                        {capturedImage ? (
                                            <CheckCircle2 className="size-3.5 text-emerald-500 shrink-0" />
                                        ) : (
                                            <CameraIcon className="size-3.5 shrink-0" />
                                        )}
                                        <span className="truncate">ถ่ายข้อมูล</span>
                                    </TabsTrigger>

                                    <TabsTrigger
                                        value="cover"
                                        disabled={isSending}
                                        className="rounded-lg text-[11px] sm:text-xs font-[k-medium] flex items-center justify-center gap-1 data-[state=active]:bg-white dark:data-[state=active]:bg-zinc-900 data-[state=active]:shadow-sm data-[state=active]:text-indigo-600 dark:data-[state=active]:text-indigo-400"
                                    >
                                        {coverImage ? (
                                            <CheckCircle2 className="size-3.5 text-emerald-500 shrink-0" />
                                        ) : (
                                            <BookImage className="size-3.5 shrink-0" />
                                        )}
                                        <span className="truncate">ถ่ายรูปหน้าปก</span>
                                    </TabsTrigger>

                                    <TabsTrigger
                                        value="barcode"
                                        disabled={isSending}
                                        className="rounded-lg text-[11px] sm:text-xs font-[k-medium] flex items-center justify-center gap-1 data-[state=active]:bg-white dark:data-[state=active]:bg-zinc-900 data-[state=active]:shadow-sm data-[state=active]:text-blue-600 dark:data-[state=active]:text-blue-400"
                                    >
                                        {scannedBarcode.trim() ? (
                                            <CheckCircle2 className="size-3.5 text-emerald-500 shrink-0" />
                                        ) : (
                                            <Barcode className="size-3.5 shrink-0" />
                                        )}
                                        <span className="truncate">บาร์โค้ด</span>
                                    </TabsTrigger>
                                </TabsList>

                                {/* ==================== TAB 1: ถ่ายข้อมูลสำหรับ AI (Required) ==================== */}
                                <TabsContent value="camera" className="space-y-4 focus-visible:outline-none">
                                    <div className="flex items-center justify-between text-xs px-0.5">
                                        <span className="font-[k-medium] text-purple-700 dark:text-purple-400">
                                            ขั้นตอนที่ 1: ถ่ายหน้าข้อมูลหนังสือ (CIP / ลิขสิทธิ์)
                                        </span>
                                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-red-500/10 text-red-600 font-[k-medium]">
                                            จำเป็น
                                        </span>
                                    </div>

                                    {capturedImage ? (
                                        <div className="space-y-3.5">
                                            <div
                                                onClick={() => {
                                                    setEnlargedImage(capturedImage)
                                                    setZoomScale(1)
                                                }}
                                                className="relative rounded-2xl overflow-hidden aspect-[3/4] bg-black shadow-inner border border-slate-200 dark:border-zinc-700 cursor-pointer"
                                            >
                                                <img
                                                    src={capturedImage}
                                                    alt="Captured AI info"
                                                    className="w-full h-full object-cover"
                                                />
                                                <div className="absolute top-3 left-3 bg-emerald-600/90 backdrop-blur-sm text-white px-2.5 py-1 rounded-full text-xs font-[k-medium] flex items-center gap-1.5">
                                                    <Check className="size-3" />
                                                    เก็บภาพข้อมูลสำหรับ AI แล้ว
                                                </div>
                                                {capturedInfo && (
                                                    <div className="absolute top-3 right-3 bg-black/75 backdrop-blur-md text-white px-2.5 py-1 rounded-full text-xs font-[k-medium] border border-white/20">
                                                        <span className="text-amber-300 font-[k-bold]">{capturedInfo.size}</span>
                                                    </div>
                                                )}
                                                <div className="absolute bottom-3 right-3 px-2.5 py-1 rounded-full bg-black/70 backdrop-blur-xs text-white text-[11px] flex items-center gap-1 border border-white/10">
                                                    <ZoomIn className="size-3.5" />
                                                    <span>แตะเพื่อขยาย</span>
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-2 gap-2.5">
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    onClick={retakeAiPhoto}
                                                    disabled={isSending}
                                                    className="w-full font-[k-medium] rounded-xl h-11 gap-1.5 cursor-pointer"
                                                >
                                                    <RefreshCw className="size-4" />
                                                    ถ่ายใหม่
                                                </Button>

                                                <Button
                                                    type="button"
                                                    onClick={() => setActiveTab("cover")}
                                                    disabled={isSending}
                                                    className="w-full font-[k-medium] rounded-xl h-11 gap-1.5 bg-purple-600 hover:bg-purple-700 text-white cursor-pointer"
                                                >
                                                    <span>ถัดไป: หน้าปก</span>
                                                    <ArrowRight className="size-4" />
                                                </Button>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="space-y-4">
                                            <div className="relative rounded-2xl overflow-hidden aspect-[3/4] bg-zinc-950 shadow-md flex items-center justify-center border border-zinc-800">
                                                {cameraError ? (
                                                    <div className="p-6 text-center text-white space-y-3">
                                                        <AlertCircle className="size-8 text-red-400 mx-auto" />
                                                        <p className="font-[k-medium] text-sm text-red-300">{cameraError}</p>
                                                        <Button
                                                            size="sm"
                                                            variant="outline"
                                                            onClick={() => {
                                                                setCameraError(null)
                                                                setCameraReady(false)
                                                            }}
                                                            className="text-xs font-[k-regular] text-white border-zinc-700"
                                                        >
                                                            ลองใหม่
                                                        </Button>
                                                    </div>
                                                ) : (
                                                    <>
                                                        <Webcam
                                                            audio={false}
                                                            ref={webcamRef}
                                                            screenshotFormat="image/jpeg"
                                                            screenshotQuality={1.0}
                                                            forceScreenshotSourceSize={true}
                                                            imageSmoothing={true}
                                                            mirrored={facingMode === "user"}
                                                            videoConstraints={{
                                                                facingMode,
                                                                width: { ideal: 1920 },
                                                                height: { ideal: 1080 },
                                                            }}
                                                            onUserMedia={(stream) => {
                                                                setCameraReady(true)
                                                                setCameraError(null)
                                                                applyContinuousFocus(stream)
                                                            }}
                                                            onUserMediaError={() => {
                                                                setCameraError("ไม่สามารถเข้าถึงกล้องได้ กรุณาอนุญาตการเข้าถึงกล้อง")
                                                            }}
                                                            className="w-full h-full object-cover"
                                                        />

                                                        <div className="absolute inset-0 pointer-events-none p-5 flex flex-col justify-between">
                                                            <div className="flex justify-between items-start">
                                                                <span className="px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-sm text-[11px] text-white/90 flex items-center gap-1.5">
                                                                    <span className="size-2 rounded-full bg-red-500 animate-pulse" />
                                                                    ถ่ายข้อมูลสำหรับ AI
                                                                </span>
                                                            </div>

                                                            <div className="relative w-full aspect-[4/3] border-2 border-white/40 rounded-xl">
                                                                <div className="absolute -top-1 -left-1 w-4 h-4 border-t-2 border-l-2 border-purple-400 rounded-tl" />
                                                                <div className="absolute -top-1 -right-1 w-4 h-4 border-t-2 border-r-2 border-purple-400 rounded-tr" />
                                                                <div className="absolute -bottom-1 -left-1 w-4 h-4 border-b-2 border-l-2 border-purple-400 rounded-bl" />
                                                                <div className="absolute -bottom-1 -right-1 w-4 h-4 border-b-2 border-r-2 border-purple-400 rounded-br" />
                                                            </div>

                                                            <p className="text-center text-[11px] text-white/85 bg-black/50 backdrop-blur-xs py-1 px-3 rounded-full mx-auto">
                                                                ส่องหน้าข้อมูลทางบรรณานุกรม (CIP) ให้ตัวอักษรชัดเจน
                                                            </p>
                                                        </div>

                                                        <button
                                                            type="button"
                                                            onClick={toggleFacingMode}
                                                            className="absolute top-3 right-3 z-10 w-9 h-9 rounded-full bg-black/60 backdrop-blur-sm text-white flex items-center justify-center hover:bg-black/80 active:scale-95 transition-all shadow-md"
                                                            title="สลับกล้องหน้า/หลัง"
                                                        >
                                                            <SwitchCamera className="size-4" />
                                                        </button>
                                                    </>
                                                )}
                                            </div>

                                            <div className="flex flex-col items-center justify-center pt-1">
                                                <button
                                                    type="button"
                                                    onClick={captureAiDataPhoto}
                                                    disabled={!cameraReady || !!cameraError}
                                                    className="w-18 h-18 rounded-full border-4 border-purple-600 p-1 flex items-center justify-center hover:scale-105 active:scale-95 transition-all disabled:opacity-50 disabled:pointer-events-none cursor-pointer group shadow-lg"
                                                    title="ถ่ายรูปข้อมูลสำหรับ AI"
                                                >
                                                    <div className="w-full h-full rounded-full bg-purple-600 group-hover:bg-purple-700 flex items-center justify-center text-white transition-colors">
                                                        <CameraIcon className="size-7" />
                                                    </div>
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                </TabsContent>

                                {/* ==================== TAB 2: ถ่ายรูปหน้าปก (Optional - ไม่ส่งให้ AI) ==================== */}
                                <TabsContent value="cover" className="space-y-4 focus-visible:outline-none">
                                    <div className="flex items-center justify-between text-xs px-0.5">
                                        <span className="font-[k-medium] text-indigo-700 dark:text-indigo-400">
                                            ขั้นตอนที่ 2: ถ่ายรูปหน้าปกหนังสือ (แสดงบนเว็บ)
                                        </span>
                                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-zinc-800 text-muted-foreground font-[k-regular]">
                                            ไม่บังคับ
                                        </span>
                                    </div>

                                    {coverImage ? (
                                        <div className="space-y-3.5">
                                            <div
                                                onClick={() => {
                                                    setEnlargedImage(coverImage)
                                                    setZoomScale(1)
                                                }}
                                                className="relative rounded-2xl overflow-hidden aspect-[3/4] bg-black shadow-inner border border-slate-200 dark:border-zinc-700 cursor-pointer"
                                            >
                                                <img
                                                    src={coverImage}
                                                    alt="Captured book cover"
                                                    className="w-full h-full object-cover"
                                                />
                                                <div className="absolute top-3 left-3 bg-indigo-600/90 backdrop-blur-sm text-white px-2.5 py-1 rounded-full text-xs font-[k-medium] flex items-center gap-1.5">
                                                    <Check className="size-3" />
                                                    เก็บภาพหน้าปกแล้ว
                                                </div>
                                                {coverInfo && (
                                                    <div className="absolute top-3 right-3 bg-black/75 backdrop-blur-md text-white px-2.5 py-1 rounded-full text-xs font-[k-medium] border border-white/20">
                                                        <span className="text-emerald-300 font-[k-bold]">{coverInfo.size}</span>
                                                    </div>
                                                )}
                                                <div className="absolute bottom-3 right-3 px-2.5 py-1 rounded-full bg-black/70 backdrop-blur-xs text-white text-[11px] flex items-center gap-1 border border-white/10">
                                                    <ZoomIn className="size-3.5" />
                                                    <span>แตะเพื่อขยาย</span>
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-3 gap-2">
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    onClick={clearCoverPhoto}
                                                    disabled={isSending}
                                                    className="font-[k-medium] rounded-xl h-11 gap-1 text-xs cursor-pointer"
                                                >
                                                    <RefreshCw className="size-3.5" />
                                                    ถ่ายใหม่
                                                </Button>
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    onClick={clearCoverPhoto}
                                                    disabled={isSending}
                                                    className="font-[k-medium] rounded-xl h-11 gap-1 text-xs text-red-600 hover:text-red-700 cursor-pointer"
                                                >
                                                    <Trash2 className="size-3.5" />
                                                    ไม่ใช้ปก
                                                </Button>
                                                <Button
                                                    type="button"
                                                    onClick={() => setActiveTab("barcode")}
                                                    disabled={isSending}
                                                    className="font-[k-medium] rounded-xl h-11 gap-1 text-xs bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
                                                >
                                                    <span>บาร์โค้ด</span>
                                                    <ArrowRight className="size-3.5" />
                                                </Button>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="space-y-4">
                                            <div className="relative rounded-2xl overflow-hidden aspect-[3/4] bg-zinc-950 shadow-md flex items-center justify-center border border-zinc-800">
                                                {cameraError ? (
                                                    <div className="p-6 text-center text-white space-y-3">
                                                        <AlertCircle className="size-8 text-red-400 mx-auto" />
                                                        <p className="font-[k-medium] text-sm text-red-300">{cameraError}</p>
                                                    </div>
                                                ) : (
                                                    <>
                                                        <Webcam
                                                            audio={false}
                                                            ref={coverWebcamRef}
                                                            screenshotFormat="image/jpeg"
                                                            screenshotQuality={1.0}
                                                            forceScreenshotSourceSize={true}
                                                            imageSmoothing={true}
                                                            mirrored={facingMode === "user"}
                                                            videoConstraints={{
                                                                facingMode,
                                                                width: { ideal: 1920 },
                                                                height: { ideal: 1080 },
                                                            }}
                                                            onUserMedia={(stream) => {
                                                                setCoverCameraReady(true)
                                                                setCameraError(null)
                                                                applyContinuousFocus(stream)
                                                            }}
                                                            onUserMediaError={() => {
                                                                setCameraError("ไม่สามารถเข้าถึงกล้องได้ กรุณาอนุญาตการเข้าถึงกล้อง")
                                                            }}
                                                            className="w-full h-full object-cover"
                                                        />

                                                        <div className="absolute inset-0 pointer-events-none p-5 flex flex-col justify-between">
                                                            <div className="flex justify-between items-start">
                                                                <span className="px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-sm text-[11px] text-white/90 flex items-center gap-1.5">
                                                                    <BookImage className="size-3.5 text-indigo-400" />
                                                                    ถ่ายรูปหน้าปกหนังสือ
                                                                </span>
                                                            </div>

                                                            <div className="relative w-4/5 mx-auto aspect-[3/4] border-2 border-indigo-400/70 rounded-xl">
                                                                <div className="absolute -top-1 -left-1 w-4 h-4 border-t-2 border-l-2 border-indigo-400 rounded-tl" />
                                                                <div className="absolute -top-1 -right-1 w-4 h-4 border-t-2 border-r-2 border-indigo-400 rounded-tr" />
                                                                <div className="absolute -bottom-1 -left-1 w-4 h-4 border-b-2 border-l-2 border-indigo-400 rounded-bl" />
                                                                <div className="absolute -bottom-1 -right-1 w-4 h-4 border-b-2 border-r-2 border-indigo-400 rounded-br" />
                                                            </div>

                                                            <p className="text-center text-[11px] text-white/85 bg-black/50 backdrop-blur-xs py-1 px-3 rounded-full mx-auto">
                                                                จัดวางหน้าปกหนังสือให้อยู่ในกรอบสำหรับแสดงบนหน้าเว็บ
                                                            </p>
                                                        </div>

                                                        <button
                                                            type="button"
                                                            onClick={toggleFacingMode}
                                                            className="absolute top-3 right-3 z-10 w-9 h-9 rounded-full bg-black/60 backdrop-blur-sm text-white flex items-center justify-center hover:bg-black/80 active:scale-95 transition-all shadow-md"
                                                            title="สลับกล้องหน้า/หลัง"
                                                        >
                                                            <SwitchCamera className="size-4" />
                                                        </button>
                                                    </>
                                                )}
                                            </div>

                                            <div className="flex items-center justify-between gap-3 pt-1">
                                                <div className="w-24" />
                                                <button
                                                    type="button"
                                                    onClick={captureCoverPhoto}
                                                    disabled={!coverCameraReady || !!cameraError}
                                                    className="w-18 h-18 rounded-full border-4 border-indigo-600 p-1 flex items-center justify-center hover:scale-105 active:scale-95 transition-all disabled:opacity-50 disabled:pointer-events-none cursor-pointer group shadow-lg shrink-0"
                                                    title="ถ่ายรูปหน้าปก"
                                                >
                                                    <div className="w-full h-full rounded-full bg-indigo-600 group-hover:bg-indigo-700 flex items-center justify-center text-white transition-colors">
                                                        <BookImage className="size-7" />
                                                    </div>
                                                </button>
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() => setActiveTab("barcode")}
                                                    className="w-24 text-xs font-[k-medium] text-muted-foreground hover:text-foreground cursor-pointer"
                                                >
                                                    ข้ามไปบาร์โค้ด →
                                                </Button>
                                            </div>
                                        </div>
                                    )}
                                </TabsContent>

                                {/* ==================== TAB 3: บาร์โค้ด (เก็บค่าในเว็บ) + ปุ่มส่งพร้อมกัน ==================== */}
                                <TabsContent value="barcode" className="space-y-4 focus-visible:outline-none">
                                    <div className="flex items-center justify-between text-xs px-0.5">
                                        <span className="font-[k-medium] text-blue-700 dark:text-blue-400">
                                            ขั้นตอนที่ 3: สแกนบาร์โค้ดและกดส่งวิเคราะห์
                                        </span>
                                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-zinc-800 text-muted-foreground font-[k-regular]">
                                            ไม่บังคับ
                                        </span>
                                    </div>

                                    {/* กล้องสแกนบาร์โค้ด หรือ แสดงผลเมื่อเก็บค่าแล้ว */}
                                    {!isBarcodeScannerPaused ? (
                                        <div className="space-y-2.5">
                                            <div className="relative rounded-2xl overflow-hidden aspect-[16/10] bg-zinc-950 shadow-md flex items-center justify-center border border-zinc-800">
                                                {cameraError ? (
                                                    <div className="p-5 text-center text-white space-y-2">
                                                        <AlertCircle className="size-7 text-red-400 mx-auto" />
                                                        <p className="font-[k-medium] text-xs text-red-300">{cameraError}</p>
                                                    </div>
                                                ) : (
                                                    <>
                                                        <Webcam
                                                            audio={false}
                                                            ref={barcodeWebcamRef}
                                                            mirrored={facingMode === "user"}
                                                            videoConstraints={{
                                                                facingMode,
                                                                width: { ideal: 1920 },
                                                                height: { ideal: 1080 },
                                                            }}
                                                            onUserMedia={(stream) => {
                                                                setCameraError(null)
                                                                applyContinuousFocus(stream)
                                                            }}
                                                            onUserMediaError={() => {
                                                                setCameraError("ไม่สามารถเปิดกล้องสดได้ กรุณาอนุญาตการใช้กล้อง")
                                                            }}
                                                            className="w-full h-full object-cover"
                                                        />

                                                        <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center p-4">
                                                            <div className="relative w-11/12 h-24 border-2 border-blue-400/90 rounded-2xl bg-black/15 flex items-center justify-center shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]">
                                                                <div className="w-11/12 h-0.5 bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.95)] animate-pulse" />
                                                            </div>
                                                        </div>

                                                        <button
                                                            type="button"
                                                            onClick={toggleFacingMode}
                                                            className="absolute top-2.5 right-2.5 z-10 w-8 h-8 rounded-full bg-black/60 backdrop-blur-sm text-white flex items-center justify-center hover:bg-black/80 active:scale-95 transition-all"
                                                            title="สลับกล้องหน้า/หลัง"
                                                        >
                                                            <SwitchCamera className="size-4" />
                                                        </button>
                                                    </>
                                                )}
                                            </div>

                                            <div className="flex items-center justify-between gap-2">
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    disabled={isScanningBarcodePhoto || isSending}
                                                    onClick={() => barcodePhotoInputRef.current?.click()}
                                                    className="text-xs font-[k-regular] h-8 rounded-lg gap-1.5 cursor-pointer"
                                                >
                                                    {isScanningBarcodePhoto ? (
                                                        <>
                                                            <Loader2 className="size-3.5 animate-spin" />
                                                            <span>กำลังอ่านบาร์โค้ด...</span>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <CameraIcon className="size-3.5" />
                                                            <span>ถ่ายรูปบาร์โค้ดชัดสูง (iOS)</span>
                                                        </>
                                                    )}
                                                </Button>
                                                <span className="text-[11px] font-[k-light] text-muted-foreground">
                                                    ส่องแล้วเก็บไว้ในหน้าเว็บทันที
                                                </span>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/60 dark:bg-emerald-950/20 p-3 flex items-center justify-between gap-2">
                                            <div className="flex items-center gap-2 min-w-0">
                                                <CheckCircle2 className="size-4 text-emerald-600 shrink-0" />
                                                <div className="min-w-0">
                                                    <p className="text-[11px] text-muted-foreground font-[k-light]">
                                                        บาร์โค้ดที่สแกนเก็บไว้
                                                    </p>
                                                    <p className="font-mono font-bold text-sm text-foreground truncate">
                                                        {scannedBarcode}
                                                    </p>
                                                </div>
                                            </div>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                disabled={isSending}
                                                onClick={() => setIsBarcodeScannerPaused(false)}
                                                className="h-8 text-xs font-[k-medium] rounded-lg gap-1 shrink-0 cursor-pointer"
                                            >
                                                <RefreshCw className="size-3.5" />
                                                สแกนใหม่
                                            </Button>
                                        </div>
                                    )}

                                    {/* ช่องตรวจสอบ / พิมพ์แก้ไขบาร์โค้ดที่เก็บไว้ในหน้าเว็บ */}
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-[k-medium] text-foreground flex items-center justify-between">
                                            <span>หมายเลขบาร์โค้ดตัวเล่ม (เก็บไว้ส่งพร้อมกัน)</span>
                                            {scannedBarcode && (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setScannedBarcode("")
                                                        setIsBarcodeScannerPaused(false)
                                                    }}
                                                    className="text-[11px] text-red-500 hover:underline cursor-pointer"
                                                >
                                                    ล้างค่า
                                                </button>
                                            )}
                                        </label>
                                        <Input
                                            type="text"
                                            maxLength={20}
                                            value={scannedBarcode}
                                            onChange={(e) => setScannedBarcode(e.target.value.slice(0, 20))}
                                            placeholder="ส่องบาร์โค้ดด้านบน หรือพิมพ์รหัสด้วยตนเอง..."
                                            disabled={isSending}
                                            className="h-10 font-mono text-sm rounded-xl"
                                        />
                                    </div>

                                    <input
                                        ref={barcodePhotoInputRef}
                                        type="file"
                                        accept="image/*"
                                        capture="environment"
                                        className="hidden"
                                        onChange={handleBarcodePhotoChange}
                                    />

                                    {/* สรุปรายการทั้ง 3 อย่างก่อนกดส่งในครั้งเดียว */}
                                    <div className="rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200 dark:border-zinc-800 p-3.5 space-y-2.5">
                                        <div className="flex items-center justify-between">
                                            <span className="font-[k-medium] text-xs text-foreground">
                                                สรุปข้อมูลที่จะส่งพร้อมกัน
                                            </span>
                                            <span className="text-[11px] font-[k-light] text-muted-foreground">
                                                แนะนำให้ครบทั้ง 3 อย่าง
                                            </span>
                                        </div>

                                        <div className="divide-y divide-slate-200/70 dark:divide-zinc-700/60 text-xs">
                                            {/* Item 1: AI Image */}
                                            <div className="py-2 flex items-center justify-between gap-2">
                                                <div className="flex items-center gap-2 min-w-0">
                                                    {capturedImage ? (
                                                        <img
                                                            src={capturedImage}
                                                            alt="AI Data thumb"
                                                            className="size-9 rounded-lg object-cover border shrink-0"
                                                        />
                                                    ) : (
                                                        <div className="size-9 rounded-lg bg-red-500/10 text-red-500 flex items-center justify-center shrink-0">
                                                            <AlertCircle className="size-4" />
                                                        </div>
                                                    )}
                                                    <div className="min-w-0">
                                                        <p className="font-[k-medium] text-foreground truncate">
                                                            1. รูปข้อมูลสำหรับ AI
                                                        </p>
                                                        <p className={cn("text-[11px]", capturedImage ? "text-emerald-600" : "text-red-500")}>
                                                            {capturedImage ? "พร้อมส่งวิเคราะห์แล้ว" : "ยังไม่ได้ถ่ายรูป (จำเป็น)"}
                                                        </p>
                                                    </div>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => setActiveTab("camera")}
                                                    className="text-[11px] font-[k-medium] text-purple-600 hover:underline shrink-0 cursor-pointer"
                                                >
                                                    {capturedImage ? "เปลี่ยนรูป" : "ไปถ่ายรูป"}
                                                </button>
                                            </div>

                                            {/* Item 2: Cover Image */}
                                            <div className="py-2 flex items-center justify-between gap-2">
                                                <div className="flex items-center gap-2 min-w-0">
                                                    {coverImage ? (
                                                        <img
                                                            src={coverImage}
                                                            alt="Cover thumb"
                                                            className="size-9 rounded-lg object-cover border shrink-0"
                                                        />
                                                    ) : (
                                                        <div className="size-9 rounded-lg bg-slate-200/70 dark:bg-zinc-700 text-muted-foreground flex items-center justify-center shrink-0">
                                                            <BookImage className="size-4" />
                                                        </div>
                                                    )}
                                                    <div className="min-w-0">
                                                        <p className="font-[k-medium] text-foreground truncate">
                                                            2. รูปหน้าปกหนังสือ
                                                        </p>
                                                        <p className={cn("text-[11px]", coverImage ? "text-emerald-600" : "text-muted-foreground")}>
                                                            {coverImage ? "พร้อมเก็บขึ้น Server" : "ไม่ได้แนบ (ไม่บังคับ)"}
                                                        </p>
                                                    </div>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => setActiveTab("cover")}
                                                    className="text-[11px] font-[k-medium] text-indigo-600 hover:underline shrink-0 cursor-pointer"
                                                >
                                                    {coverImage ? "เปลี่ยนปก" : "ถ่ายปก"}
                                                </button>
                                            </div>

                                            {/* Item 3: Barcode */}
                                            <div className="pt-2 flex items-center justify-between gap-2">
                                                <div className="flex items-center gap-2 min-w-0">
                                                    <div
                                                        className={cn(
                                                            "size-9 rounded-lg flex items-center justify-center shrink-0",
                                                            scannedBarcode.trim()
                                                                ? "bg-blue-500/10 text-blue-600"
                                                                : "bg-slate-200/70 dark:bg-zinc-700 text-muted-foreground"
                                                        )}
                                                    >
                                                        <Barcode className="size-4" />
                                                    </div>
                                                    <div className="min-w-0">
                                                        <p className="font-[k-medium] text-foreground truncate">
                                                            3. หมายเลขบาร์โค้ด
                                                        </p>
                                                        <p className={cn("text-[11px] font-mono truncate", scannedBarcode.trim() ? "text-emerald-600 font-semibold" : "text-muted-foreground font-[k-light]")}>
                                                            {scannedBarcode.trim() || "ไม่ได้ระบุ (ไม่บังคับ)"}
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* ปุ่มส่งทั้งหมดพร้อมกันในครั้งเดียว */}
                                    <Button
                                        type="button"
                                        onClick={handleSendAllToAI}
                                        disabled={isSending || !capturedImage}
                                        className="w-full h-12 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-[k-medium] text-sm shadow-md gap-2 cursor-pointer disabled:opacity-55"
                                    >
                                        {isSending ? (
                                            <>
                                                <Loader2 className="size-4 animate-spin" />
                                                <span>กำลังส่งให้ AI วิเคราะห์...</span>
                                            </>
                                        ) : !capturedImage ? (
                                            <>
                                                <AlertCircle className="size-4" />
                                                <span>กรุณาถ่ายรูปข้อมูลในแท็บแรกก่อนส่ง</span>
                                            </>
                                        ) : (
                                            <>
                                                <Send className="size-4" />
                                                <span>ส่งให้ AI วิเคราะห์พร้อมกัน ({completedCount}/3)</span>
                                            </>
                                        )}
                                    </Button>
                                </TabsContent>
                            </Tabs>
                        </CardContent>
                    </Card>
                )}

                {/* Session & AI Model Footer Card */}
                <div className="bg-white dark:bg-zinc-900 rounded-2xl shadow-sm border border-slate-200 dark:border-zinc-800 p-4">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                            <div className="w-10 h-10 rounded-xl bg-purple-600/10 dark:bg-purple-500/20 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                                <CameraIcon className="size-5" />
                            </div>
                            <div>
                                <p className="font-[k-light] text-xs text-muted-foreground">
                                    LIS CMU Book Catalog
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-[k-medium] bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700">
                            {isConnected ? (
                                <>
                                    <span className="size-2 rounded-full bg-emerald-500 animate-pulse" />
                                    <span className="text-emerald-600 dark:text-emerald-400">เชื่อมต่อแล้ว</span>
                                </>
                            ) : (
                                <>
                                    <span className="size-2 rounded-full bg-amber-500 animate-pulse" />
                                    <span className="text-amber-600 dark:text-amber-400">กำลังเชื่อมต่อ</span>
                                </>
                            )}
                        </div>
                    </div>

                    <div className="mt-3 pt-3 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between text-xs text-muted-foreground font-[k-regular]">
                        <span>รหัสเซสชัน (Session ID):</span>
                        <span className="font-[k-medium] text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/50 px-2 py-0.5 rounded border border-purple-200 dark:border-purple-800">
                            {sessionId || "ไม่ระบุ"}
                        </span>
                    </div>

                    <div className="mt-3 pt-3 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between gap-3 text-xs font-[k-regular]">
                        <span className="text-muted-foreground flex items-center gap-1.5 shrink-0">
                            <span>เลือก AI Model</span>
                        </span>
                        <Select
                            value={selectedModel}
                            onValueChange={handleModelChange}
                            disabled={isSending}
                        >
                            <SelectTrigger className="h-8 w-[210px] text-xs font-[k-medium] rounded-lg border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800/70 cursor-pointer">
                                <SelectValue placeholder="เลือกโมเดล AI">
                                    {selectedModel}
                                </SelectValue>
                            </SelectTrigger>
                            <SelectContent className="font-[k-regular]">
                                {AI_MODEL_OPTIONS.map((model) => (
                                    <SelectItem
                                        key={model.value}
                                        value={model.value}
                                        className="text-xs font-[k-regular] cursor-pointer"
                                    >
                                        {model.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                </div>

                <p className="text-center text-xs text-muted-foreground font-[k-light]">
                    ข้อมูลทั้งหมดจะถูกส่งต่อไปเปิดหน้าต่างตรวจสอบบนคอมพิวเตอร์ในครั้งเดียว
                </p>
            </div>

            {/* Enlarged Image Lightbox Modal */}
            <AnimatePresence>
                {enlargedImage && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="fixed inset-0 z-50 bg-black/95 backdrop-blur-md flex flex-col justify-between select-none"
                        onClick={() => {
                            setEnlargedImage(null)
                            setZoomScale(1)
                        }}
                    >
                        <div
                            className="flex items-center justify-between w-full px-4 py-3 bg-zinc-950/80 backdrop-blur-sm border-b border-white/10 z-10 text-white"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="flex items-center gap-2">
                                <span className="font-[k-medium] text-sm sm:text-base flex items-center gap-1.5 text-white">
                                    <CheckCircle2 className="size-4 text-emerald-400" />
                                    ตรวจสอบภาพต้นฉบับ
                                </span>
                            </div>
                            <div className="flex items-center gap-2">
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setZoomScale((prev) => (prev === 1 ? 2 : 1))}
                                    className="h-8 px-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white font-[k-regular] text-xs cursor-pointer flex items-center gap-1.5"
                                >
                                    <ZoomIn className="size-3.5" />
                                    <span>{zoomScale === 1 ? "ซูม 2x" : "ขนาดปกติ 1x"}</span>
                                </Button>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => {
                                        setEnlargedImage(null)
                                        setZoomScale(1)
                                    }}
                                    className="size-8 p-0 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                                >
                                    <X className="size-5" />
                                </Button>
                            </div>
                        </div>

                        <div
                            className="flex-1 overflow-auto flex items-center justify-center p-2 sm:p-4 touch-pan-x touch-pan-y"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <motion.img
                                initial={{ scale: 0.92, opacity: 0 }}
                                animate={{ scale: 1, opacity: 1 }}
                                exit={{ scale: 0.92, opacity: 0 }}
                                transition={{ type: "spring", stiffness: 350, damping: 25 }}
                                src={enlargedImage}
                                alt="Enlarged preview"
                                style={{
                                    transform: `scale(${zoomScale})`,
                                    transition: "transform 0.25s ease-out",
                                    cursor: zoomScale > 1 ? "zoom-out" : "zoom-in",
                                }}
                                onClick={() => setZoomScale((prev) => (prev === 1 ? 2 : 1))}
                                className="max-h-[82vh] max-w-full object-contain rounded-lg shadow-2xl transition-transform"
                            />
                        </div>

                        <div
                            className="w-full flex items-center justify-between px-4 py-2.5 bg-zinc-950/80 backdrop-blur-sm border-t border-white/10 text-xs text-zinc-400 z-10"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <span className="font-[k-light] text-[11px] truncate">
                                แตะที่รูปเพื่อซูม 2x เข้า-ออก หรือแตะปุ่มปิดเพื่อกลับ
                            </span>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                    setEnlargedImage(null)
                                    setZoomScale(1)
                                }}
                                className="rounded-full bg-white/10 hover:bg-white/20 border-white/20 text-white font-[k-regular] text-xs h-7 px-3 cursor-pointer shrink-0 ml-2"
                            >
                                ปิด
                            </Button>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    )
}

export default CameraPage
