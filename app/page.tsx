'use client'

import React, { useCallback, useEffect, useRef, useState } from "react"
import dynamic from "next/dynamic"
import { useRouter } from "next/navigation"
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion"
import { ArrowRight } from "lucide-react"
import LightRays from "../components/LightRays"

const ScrollDrivenModelCanvas = dynamic(
  () =>
    import("@/components/LibraryScrollModels3D").then(
      (m) => m.ScrollDrivenModelCanvas
    ),
  { ssr: false }
)

// กำหนดวัน-เวลาเป้าหมายสำหรับ Countdown (สามารถปรับแก้ได้ตามวันจัดงานจริง)
const COUNTDOWN_TARGET_ISO = "2027-02-14T09:00:00+07:00"

// Mock รูปภาพ 5 รูปสำหรับช่วง Scroll-driven (สามารถเปลี่ยน path รูปและข้อความได้ตรงนี้)
const SHOWCASE_IMAGES = [
  {
    step: "01",
    title: "โรงเรียนวัดห้วยแก้ว",
    desc: "จุดเริ่มต้นของพื้นที่แห่งการเรียนรู้และจินตนาการสำหรับนักเรียนทุกคน",
    image: "/school.jpg",
    enterFrom: { x: -160, y: 120, rotate: -10 },
    restAt: { x: -250, y: -115, rotate: -11, scale: 0.44 },
  },
  {
    step: "02",
    title: "คลังหนังสือหลากหลายหมวดหมู่",
    desc: "รวบรวมหนังสือเรียน นิทาน และวรรณกรรมเยาวชนเพื่อเปิดโลกกว้าง",
    image: "/cover.png",
    enterFrom: { x: 180, y: 110, rotate: 10 },
    restAt: { x: 255, y: -110, rotate: 9, scale: 0.44 },
  },
  {
    step: "03",
    title: "พลังแห่งการแบ่งปัน 2569",
    desc: "โครงการผ้าป่าหนังสือสร้างห้องสมุดที่ร่วมแรงร่วมใจจากชุมชนและผู้ใหญ่ใจดี",
    image: "/imgs/uni.webp",
    enterFrom: { x: -140, y: 140, rotate: -8 },
    restAt: { x: -265, y: 115, rotate: 7, scale: 0.44 },
  },
  {
    step: "04",
    title: "ห้องสมุดมีชีวิต",
    desc: "บรรยากาศที่ชวนให้นักเรียนอยากเข้ามาอ่าน ค้นคว้า และต่อยอดความคิด",
    image: "/imgs/school.jpg",
    enterFrom: { x: 150, y: 130, rotate: 8 },
    restAt: { x: 255, y: 115, rotate: -8, scale: 0.44 },
  },
  {
    step: "05",
    title: "พร้อมก้าวสู่ห้องสมุดออนไลน์",
    desc: "สืบค้นหนังสือ เช็กสถานะ และยืม-คืนได้สะดวก รวดเร็วในระบบเดียว",
    image: "/school.jpg",
    enterFrom: { x: 0, y: 150, rotate: 0 },
    restAt: { x: 0, y: 0, rotate: 0, scale: 1 },
  },
]

export default function Home() {
  const router = useRouter()
  const modelsRef = useRef<HTMLElement>(null)
  const showcaseRef = useRef<HTMLElement>(null)

  // Keep loading overlay up until both 3D models (bookshelf & macbook) finish loading
  const [bookshelfReady, setBookshelfReady] = useState(false)
  const [macbookReady, setMacbookReady] = useState(false)
  const [forceReady, setForceReady] = useState(false)
  const [timeLeft, setTimeLeft] = useState<{
    hours: string
    minutes: string
    seconds: string
  } | null>(null)

  useEffect(() => {
    const targetTime = new Date(COUNTDOWN_TARGET_ISO).getTime()

    const updateCountdown = () => {
      const diff = Math.max(0, targetTime - Date.now())
      const hours = Math.floor(diff / (1000 * 60 * 60))
      const minutes = Math.floor((diff / (1000 * 60)) % 60)
      const seconds = Math.floor((diff / 1000) % 60)

      setTimeLeft({
        hours: String(hours).padStart(2, "0"),
        minutes: String(minutes).padStart(2, "0"),
        seconds: String(seconds).padStart(2, "0"),
      })
    }

    updateCountdown()
    const interval = setInterval(updateCountdown, 1000)
    return () => clearInterval(interval)
  }, [])

  const handleBookshelfLoaded = useCallback(() => {
    setBookshelfReady(true)
  }, [])

  const handleMacbookLoaded = useCallback(() => {
    setMacbookReady(true)
  }, [])

  // Safety fallback so slow/failed network never blocks the page indefinitely
  useEffect(() => {
    const timer = setTimeout(() => {
      setForceReady(true)
    }, 10000)
    return () => clearTimeout(timer)
  }, [])

  const isLoading = !forceReady && !(bookshelfReady && macbookReady)

  // Track entrance of Section 2 (3D Models) for seamless dark-to-white crossfade
  const { scrollYProgress: enterProgress } = useScroll({
    target: modelsRef,
    offset: ["start end", "start start"],
  })
  const smoothEnter = useSpring(enterProgress, {
    stiffness: 160,
    damping: 28,
    restDelta: 0.001,
  })

  // Seamless page-wide background transition (#0e1111 -> #ffffff) with zero borders
  const bgColor = useTransform(smoothEnter, [0, 0.75], ["#0e1111", "#ffffff"])
  const heroOpacity = useTransform(smoothEnter, [0, 0.55], [1, 0])

  // Section 2: 3D Models (Bookshelf & MacBook) scroll progress
  const { scrollYProgress: modelsScrollProgress } = useScroll({
    target: modelsRef,
    offset: ["start end", "end end"],
  })
  const smoothModelsProgress = useSpring(modelsScrollProgress, {
    stiffness: 130,
    damping: 24,
    restDelta: 0.001,
  })
  const bookshelfX = useTransform(smoothModelsProgress, [0.08, 0.5], [-70, 0])
  const macbookX = useTransform(smoothModelsProgress, [0.08, 0.5], [70, 0])
  const modelsOpacity = useTransform(smoothModelsProgress, [0.08, 0.24], [0, 1])

  // Section 3: 5-Image Showcase scroll progress
  const { scrollYProgress: showcaseProgress } = useScroll({
    target: showcaseRef,
    offset: ["start end", "end end"],
  })
  const smoothShowcaseProgress = useSpring(showcaseProgress, {
    stiffness: 140,
    damping: 26,
    restDelta: 0.001,
  })

  const decorLeftX = useTransform(smoothShowcaseProgress, [0.1, 1], [-80, 90])
  const decorRightX = useTransform(smoothShowcaseProgress, [0.1, 1], [80, -90])

  // Show bottom CTA only after scrolling all the way to the bottom + 1s delay
  const [atBottomEnd, setAtBottomEnd] = useState(false)
  const [showBottomCta, setShowBottomCta] = useState(false)

  useMotionValueEvent(showcaseProgress, "change", (latest) => {
    if (latest >= 0.96) {
      setAtBottomEnd(true)
    } else if (latest < 0.92) {
      setAtBottomEnd(false)
      setShowBottomCta(false)
    }
  })

  useEffect(() => {
    if (!atBottomEnd) return
    const timer = setTimeout(() => {
      setShowBottomCta(true)
    }, 1000)
    return () => clearTimeout(timer)
  }, [atBottomEnd])

  return (
    <motion.div
      style={{ backgroundColor: bgColor }}
      className="relative text-white w-full overflow-x-clip selection:bg-black/15"
    >
      <AnimatePresence>
        {isLoading && (
          <motion.div
            key="page-loader"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
            className="fixed inset-0 z-50 bg-[#0e1111] flex flex-col items-center justify-center gap-3 pointer-events-auto"
          >
            <div className="size-8 rounded-full border-2 border-white/20 border-t-white animate-spin" />
            <p className="font-[k-light] text-xs tracking-wider text-white/60">
              กำลังโหลด...
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ============================================================
          SECTION 1: HERO (โรงเรียนวัดห้วยแก้ว)
         ============================================================ */}
      <motion.section
        style={{ opacity: heroOpacity }}
        className="relative text-white w-full h-screen flex flex-col items-center justify-center overflow-hidden px-6"
      >
        <div className="absolute inset-0 pointer-events-none [mask-image:linear-gradient(to_bottom,black_60%,transparent_100%)]">
          <LightRays
            raysOrigin="top-center"
            raysColor="#ffffff"
            raysSpeed={1}
            lightSpread={0.55}
            rayLength={3}
            followMouse={true}
            mouseInfluence={0.1}
            noiseAmount={0}
            distortion={0}
            className="custom-rays"
            pulsating={false}
            fadeDistance={1}
            saturation={1}
          />
        </div>

        {/* Center Hero Typography & Single CTA */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-20 flex flex-col items-center text-center max-w-3xl"
        >

          <h1 className="font-[k-medium] text-white text-4xl sm:text-6xl lg:text-[64px] tracking-tight leading-[1.12]">
            โรงเรียนวัดห้วยแก้ว
          </h1>

          <p className="mt-4 font-[k-light] text-white/65 text-base sm:text-xl max-w-xl leading-relaxed">
            โครงการผ้าป่าหนังสือสร้างห้องสมุด 2569
          </p>

          {/* Minimal Countdown Timer (Hours : Minutes : Seconds) */}
          <div
            aria-label="Countdown timer"
            className="mt-6 inline-flex items-center gap-3 sm:gap-4 text-white select-none"
          >
            {[
              { value: timeLeft?.hours ?? "--", label: "Hours" },
              { value: timeLeft?.minutes ?? "--", label: "Minutes" },
              { value: timeLeft?.seconds ?? "--", label: "Seconds" },
            ].map((item, idx) => (
              <React.Fragment key={item.label}>
                {idx > 0 && (
                  <span className="text-white/25 font-[k-light] text-xl sm:text-2xl -mt-4">
                    :
                  </span>
                )}
                <div className="flex flex-col items-center min-w-[44px] sm:min-w-[52px]">
                  <span className="font-[k-medium] text-2xl sm:text-3xl tracking-tight tabular-nums text-white/95">
                    {item.value}
                  </span>
                  <span className="mt-0.5 font-[k-light] text-[10px] sm:text-[11px] uppercase tracking-[0.18em] text-white/40">
                    {item.label}
                  </span>
                </div>
              </React.Fragment>
            ))}
          </div>

          <motion.button
            type="button"
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => router.push("/library")}
            className="mt-8 h-12 px-7 rounded-full bg-white text-[#0e1111] hover:bg-white/90 font-[k-medium] text-sm sm:text-base inline-flex items-center gap-2.5 shadow-[0_12px_40px_rgba(255,255,255,0.18)] cursor-pointer transition-colors"
          >
            <span>เข้าสู่ห้องสมุด</span>
            <ArrowRight className="size-4" />
          </motion.button>
        </motion.div>
      </motion.section>

      {/* ============================================================
          SECTION 2: SCROLL-DRIVEN 3D SHOWCASE (BOOKSHELF & MACBOOK)
         ============================================================ */}
      <section
        ref={modelsRef}
        className="relative h-[280vh] w-full text-[#1d1d1f]"
      >
        <div className="sticky top-0 h-screen w-full overflow-hidden flex flex-col items-center justify-center py-10 sm:py-14 px-6">
          {/* Top Title */}
          <motion.div
            style={{ opacity: modelsOpacity }}
            className="relative z-20 text-center max-w-2xl space-y-2 mb-4 sm:mb-6"
          >
            <span className="inline-block px-3.5 py-1 rounded-full bg-black/[0.05] text-xs font-[k-medium] text-[#515154]">
              เชื่อมต่อโลกการอ่าน
            </span>
            <h2 className="font-[k-medium] text-2xl sm:text-4xl lg:text-5xl tracking-tight text-[#1d1d1f]">
              จากชั้นหนังสือจริง สู่หน้าจอออนไลน์
            </h2>
            <p className="font-[k-light] text-xs sm:text-base text-[#6e6e73]">
              เลื่อนเพื่อหมุนชมชั้นหนังสือและระบบห้องสมุดดิจิทัลโรงเรียนวัดห้วยแก้ว
            </p>
          </motion.div>

          {/* Center 3D Models Stage */}
          <div className="relative z-10 w-full max-w-6xl grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-8 items-center">
            {/* Left: 3D Bookshelf */}
            <motion.div
              style={{ x: bookshelfX, opacity: modelsOpacity }}
              className="flex flex-col items-center justify-center"
            >
              <div className="w-full max-w-[320px] sm:max-w-[400px] h-[230px] sm:h-[320px]">
                <ScrollDrivenModelCanvas
                  model="bookshelf"
                  progress={smoothModelsProgress}
                  onLoaded={handleBookshelfLoaded}
                  className="w-full h-full"
                />
              </div>
              <div className="text-center mt-1">
                <p className="font-[k-medium] text-sm sm:text-base text-[#1d1d1f]">
                  ชั้นหนังสือห้องสมุด
                </p>
                <p className="font-[k-light] text-xs text-[#6e6e73]">
                  คลังหนังสือจริงแยกตามหมวดหมู่ชัดเจน
                </p>
              </div>
            </motion.div>

            {/* Right: 3D MacBook */}
            <motion.div
              style={{ x: macbookX, opacity: modelsOpacity }}
              className="flex flex-col items-center justify-center"
            >
              <div className="w-full max-w-[320px] sm:max-w-[400px] h-[230px] sm:h-[320px]">
                <ScrollDrivenModelCanvas
                  model="macbook"
                  progress={smoothModelsProgress}
                  onLoaded={handleMacbookLoaded}
                  className="w-full h-full"
                />
              </div>
              <div className="text-center mt-1">
                <p className="font-[k-medium] text-sm sm:text-base text-[#1d1d1f]">
                  ระบบห้องสมุดออนไลน์
                </p>
                <p className="font-[k-light] text-xs text-[#6e6e73]">
                  สืบค้นหนังสือและตรวจสอบสถานะได้ทันที
                </p>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ============================================================
          SECTION 3: SCROLL-DRIVEN STICKY 5-IMAGE SHOWCASE (SEAMLESS)
         ============================================================ */}
      <section
        ref={showcaseRef}
        className="relative h-[700vh] w-full text-[#1d1d1f]"
      >
        <div className="sticky top-0 h-screen w-full overflow-hidden flex flex-col items-center justify-between py-10 sm:py-14 px-6">
          {/* Moving Background Soft Blobs */}
          <motion.div
            style={{ x: decorLeftX }}
            className="absolute top-[16%] left-[12%] w-72 h-72 rounded-full bg-sky-100/70 blur-3xl pointer-events-none"
          />
          <motion.div
            style={{ x: decorRightX }}
            className="absolute bottom-[14%] right-[12%] w-80 h-80 rounded-full bg-amber-100/60 blur-3xl pointer-events-none"
          />

          {/* Top Dynamic Caption */}
          <div className="relative z-30 w-full max-w-2xl text-center min-h-[96px] flex flex-col items-center justify-center">
            {SHOWCASE_IMAGES.map((item, idx) => (
              <ScrollDrivenCaption
                key={item.step}
                item={item}
                index={idx}
                total={SHOWCASE_IMAGES.length}
                progress={smoothShowcaseProgress}
              />
            ))}
          </div>

          {/* Center Pinned Stage: 5 Images Shifting Position on Scroll */}
          <div className="relative z-20 w-full max-w-5xl flex-1 flex items-center justify-center my-4">
            {SHOWCASE_IMAGES.map((item, idx) => (
              <ScrollDrivenPhoto
                key={item.step}
                item={item}
                index={idx}
                total={SHOWCASE_IMAGES.length}
                progress={smoothShowcaseProgress}
              />
            ))}
          </div>

          {/* Bottom Progress + Delayed CTA */}
          <div className="relative z-30 w-full max-w-md flex flex-col items-center gap-4">
            <div className="w-full flex items-center gap-2">
              {SHOWCASE_IMAGES.map((item, idx) => (
                <ScrollStepIndicator
                  key={item.step}
                  index={idx}
                  total={SHOWCASE_IMAGES.length}
                  progress={smoothShowcaseProgress}
                />
              ))}
            </div>

            <div className="min-h-[52px] flex items-center justify-center">
              <AnimatePresence>
                {showBottomCta && (
                  <motion.button
                    type="button"
                    initial={{ opacity: 0, y: 20, scale: 0.94 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 12, scale: 0.96 }}
                    transition={{ type: "spring", stiffness: 260, damping: 22 }}
                    whileHover={{ scale: 1.04 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => router.push("/library")}
                    className="h-12 px-7 rounded-full bg-[#1d1d1f] text-white hover:bg-[#1d1d1f]/90 font-[k-medium] text-sm sm:text-base inline-flex items-center gap-2.5 shadow-[0_12px_32px_rgba(0,0,0,0.16)] cursor-pointer transition-colors"
                  >
                    <span>เข้าสู่ห้องสมุด</span>
                    <ArrowRight className="size-4" />
                  </motion.button>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </section>
    </motion.div>
  )
}

function ScrollDrivenPhoto({
  item,
  index,
  total,
  progress,
}: {
  item: (typeof SHOWCASE_IMAGES)[number]
  index: number
  total: number
  progress: ReturnType<typeof useSpring>
}) {
  const startBase = 0.14
  const span = (1 - startBase) / total
  const enterStart = startBase + index * span
  const activeMid = enterStart + span * 0.45
  const exitEnd = enterStart + span

  const isFirst = index === 0
  const isLast = index === total - 1

  const opacity = useTransform(
    progress,
    isFirst
      ? [0.05, 0.14, 1]
      : [Math.max(0.1, enterStart - 0.04), enterStart + 0.05, 1],
    [0, 1, 1]
  )

  const x = useTransform(
    progress,
    isLast
      ? [enterStart - 0.04, activeMid]
      : [enterStart - 0.04, activeMid, exitEnd + 0.04],
    isLast
      ? [item.enterFrom.x, 0]
      : [item.enterFrom.x, 0, item.restAt.x]
  )

  const y = useTransform(
    progress,
    isLast
      ? [enterStart - 0.04, activeMid]
      : [enterStart - 0.04, activeMid, exitEnd + 0.04],
    isLast
      ? [item.enterFrom.y, 0]
      : [item.enterFrom.y, 0, item.restAt.y]
  )

  const scale = useTransform(
    progress,
    isLast
      ? [enterStart - 0.04, activeMid]
      : [enterStart - 0.04, activeMid, exitEnd + 0.04],
    isLast ? [0.85, 1] : [0.84, 1, item.restAt.scale]
  )

  const rotate = useTransform(
    progress,
    isLast
      ? [enterStart - 0.04, activeMid]
      : [enterStart - 0.04, activeMid, exitEnd + 0.04],
    isLast
      ? [item.enterFrom.rotate, 0]
      : [item.enterFrom.rotate, 0, item.restAt.rotate]
  )

  const zIndex = useTransform(
    progress,
    [enterStart - 0.04, activeMid, exitEnd + 0.04],
    [15, 30, 10 + index]
  )

  return (
    <motion.div
      style={{
        opacity,
        x,
        y,
        scale,
        rotate,
        zIndex,
      }}
      className="absolute w-[76vw] max-w-[380px] sm:max-w-[440px] aspect-[4/3] rounded-3xl overflow-hidden bg-white border border-black/[0.08] shadow-[0_24px_70px_rgba(0,0,0,0.14)]"
    >
      <img
        src={item.image}
        alt={item.title}
        loading="lazy"
        decoding="async"
        className="w-full h-full object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
      <div className="absolute top-3.5 left-3.5 px-3 py-1 rounded-full bg-white/90 backdrop-blur-md text-[11px] font-[k-medium] text-[#1d1d1f] shadow-xs">
        {item.step} / 0{total}
      </div>
      <div className="absolute bottom-3.5 left-4 right-4">
        <p className="font-[k-medium] text-sm sm:text-base text-white drop-shadow-xs">
          {item.title}
        </p>
      </div>
    </motion.div>
  )
}

function ScrollDrivenCaption({
  item,
  index,
  total,
  progress,
}: {
  item: (typeof SHOWCASE_IMAGES)[number]
  index: number
  total: number
  progress: ReturnType<typeof useSpring>
}) {
  const startBase = 0.14
  const span = (1 - startBase) / total
  const start = startBase + index * span
  const end = start + span

  const opacity = useTransform(
    progress,
    index === 0
      ? [0.06, 0.14, end - 0.04, end]
      : index === total - 1
      ? [start - 0.04, start + 0.05, 1]
      : [start - 0.04, start + 0.05, end - 0.04, end],
    index === 0
      ? [0, 1, 1, 0]
      : index === total - 1
      ? [0, 1, 1]
      : [0, 1, 1, 0]
  )

  const y = useTransform(
    progress,
    [Math.max(0.06, start - 0.04), start + 0.05],
    [14, 0]
  )

  return (
    <motion.div
      style={{ opacity, y }}
      className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none px-4"
    >
      <h2 className="font-[k-medium] text-2xl sm:text-4xl tracking-tight text-[#1d1d1f]">
        {item.title}
      </h2>
      <p className="font-[k-light] text-xs sm:text-base mt-1.5 max-w-lg text-[#6e6e73]">
        {item.desc}
      </p>
    </motion.div>
  )
}

function ScrollStepIndicator({
  index,
  total,
  progress,
}: {
  index: number
  total: number
  progress: ReturnType<typeof useSpring>
}) {
  const startBase = 0.14
  const span = (1 - startBase) / total
  const start = startBase + index * span
  const end = start + span
  const scaleX = useTransform(progress, [start, end], [0, 1])

  return (
    <div className="flex-1 h-1.5 rounded-full bg-black/[0.08] overflow-hidden">
      <motion.div
        style={{ scaleX }}
        className="h-full w-full bg-[#1d1d1f] origin-left"
      />
    </div>
  )
}
