'use client'

import React, { useEffect, useState, useCallback, useRef } from "react"
import dynamic from "next/dynamic"
import { useRouter } from "next/navigation"
import { motion, AnimatePresence } from "framer-motion"
import { jwtDecode } from "jwt-decode"
import { toast } from "sonner"
import { Toaster } from "@/components/ui/sonner"
import { PlayBook, resolveBookCoverUrl } from "@/class/playbook.class"
import {
    Dialog,
    DialogContent,
    DialogTitle,
} from "@/components/ui/dialog"
import {
    Search,
    BookOpen,
    ChevronLeft,
    ChevronRight,
    X,
    Barcode,
    MapPin,
    Loader2,
    LogIn,
    LogOut,
    UserCheck,
    CheckCircle2,
    AlertCircle,
    CalendarClock,
    RotateCcw,
    BookCheck,
    Trash2,
    LayoutDashboard,
    Sparkles,
    Flame,
} from "lucide-react"
import { cn } from "@/lib/utils"

const BookModel3D = dynamic(
    () => import("@/components/BookModel3D").then((m) => m.BookModel3D),
    { ssr: false }
)

const WandModel3D = dynamic(
    () => import("@/components/BookModel3D").then((m) => m.WandModel3D),
    { ssr: false }
)

interface StaffTokenPayload {
    userid: number
    username: string
    first_name?: string
    last_name?: string
    role?: number | string
    exp?: number
}

interface MemberPrivilege {
    material_cd: number
    materialName: string
    checkout_limit: number
    renewal_limit: number
}

interface BorrowMemberInfo {
    mbrid: number
    barcode_nmbr: string
    first_name: string
    last_name: string
    fullName: string
    classification: number
    classificationName: string
    activeBorrowCount: number
    privileges: MemberPrivilege[]
}

interface SessionBorrowedItem {
    bibid: number
    copyid: number
    barcode_nmbr: string
    title: string
    author: string
    collectionName: string
    days_due_back: number
    status_cd: string
    statusDescription: string
    status_begin_dt: string
    due_back_dt: string
    mbrid: number
    staff_id: number
    activeBorrowCount?: number
}

interface ReturnPendingItem {
    bibid: number
    copyid: number
    barcode_nmbr: string
    copy_desc?: string | null
    title: string
    author: string
    mbrid: number | null
    borrowerName: string
    borrowerBarcode?: string | null
    due_back_dt: string | null
    isOverdue: boolean
}

interface BookCopy {
    bibid: number
    copyid: number
    copy_desc: string | null
    barcode_nmbr: string
    status_cd: string
    due_back_dt?: string | null
}

interface BookItem {
    bibid: number
    title: string
    author: string
    isbn: string
    category: string
    call_nmbr1?: string | null
    call_nmbr2?: string | null
    call_nmbr3?: string | null
    copyCount: number
    copies: BookCopy[]
    status: string
    opac_flg: string
    has_cover?: string | null
    cover_path?: string | null
    borrowCount?: number
}

interface BookDetail {
    bibid: number
    title: string
    author: string
    material: string
    collection: string
    call_nmbr1?: string | null
    call_nmbr2?: string | null
    call_nmbr3?: string | null
    copyCount: number
    copies: BookCopy[]
    has_cover?: string | null
    cover_path?: string | null
    marc?: {
        isbn?: string
        deweyCallNumber?: string
        publisher?: string
        publicationPlace?: string
        publicationYear?: string
        edition?: string
        physicalExtent?: string
        physicalSize?: string
        summary?: string
        subjects?: string[]
    }
}

const ITEMS_PER_PAGE = 20

function formatCallNumber(b?: { call_nmbr1?: string | null; call_nmbr2?: string | null; call_nmbr3?: string | null } | null) {
    if (!b) return "-"
    return [b.call_nmbr1, b.call_nmbr2, b.call_nmbr3].filter(Boolean).join(" ") || "-"
}

function BookCarouselSection({
    title,
    subtitle,
    icon,
    books,
    loading,
    emptyText,
    showBorrowCount = false,
    actionLabel,
    onActionClick,
    onSelectBook,
}: {
    title: string
    subtitle: string
    icon: React.ReactNode
    books: BookItem[]
    loading: boolean
    emptyText: string
    showBorrowCount?: boolean
    actionLabel?: string
    onActionClick?: () => void
    onSelectBook: (book: BookItem) => void
}) {
    const trackRef = useRef<HTMLDivElement>(null)
    const isAdjustingRef = useRef<boolean>(false)
    const animFrameRef = useRef<number | null>(null)
    const animStateRef = useRef<{
        startPos: number
        totalDelta: number
        appliedDelta: number
        startTime: number
    } | null>(null)
    const canLoop = books.length > 1

    const displayBooks = canLoop
        ? [
              ...books.map((b, i) => ({ book: b, key: `clone-prev-${b.bibid}-${i}` })),
              ...books.map((b, i) => ({ book: b, key: `main-${b.bibid}-${i}` })),
              ...books.map((b, i) => ({ book: b, key: `clone-next-${b.bibid}-${i}` })),
          ]
        : books.map((b, i) => ({ book: b, key: `single-${b.bibid}-${i}` }))

    // ตั้งตำแหน่งเริ่มต้นไปที่ชุดตรงกลาง เพื่อให้เลื่อนไปทางซ้ายหรือขวาได้ต่อเนื่องไม่รู้จบ
    useEffect(() => {
        const el = trackRef.current
        if (!el || loading || !canLoop) return

        const initCenter = () => {
            const singleSetWidth = el.scrollWidth / 3
            if (singleSetWidth > 0) {
                isAdjustingRef.current = true
                el.scrollLeft = singleSetWidth
                requestAnimationFrame(() => {
                    isAdjustingRef.current = false
                })
            }
        }

        initCenter()
        const timer = setTimeout(initCenter, 80)
        return () => clearTimeout(timer)
    }, [books, loading, canLoop])

    useEffect(() => {
        return () => {
            if (animFrameRef.current !== null) {
                cancelAnimationFrame(animFrameRef.current)
            }
        }
    }, [])

    const handleTrackScroll = useCallback(() => {
        const el = trackRef.current
        if (!el || !canLoop || isAdjustingRef.current || animStateRef.current) return

        const singleSetWidth = el.scrollWidth / 3
        if (singleSetWidth <= 0) return

        if (el.scrollLeft < singleSetWidth * 0.45) {
            isAdjustingRef.current = true
            el.scrollLeft += singleSetWidth
            requestAnimationFrame(() => {
                isAdjustingRef.current = false
            })
        } else if (el.scrollLeft >= singleSetWidth * 1.55) {
            isAdjustingRef.current = true
            el.scrollLeft -= singleSetWidth
            requestAnimationFrame(() => {
                isAdjustingRef.current = false
            })
        }
    }, [canLoop])

    const scrollByAmount = (direction: "left" | "right") => {
        const el = trackRef.current
        if (!el) return

        const step = Math.max(200, Math.round(el.clientWidth * 0.78))
        const delta = direction === "left" ? -step : step

        // หากกำลังเลื่อนอยู่ ให้บวกระยะที่เหลือเข้าไปเพื่อให้การกดรัวๆ ไหลต่อเนื่องไม่สะดุด
        const remaining = animStateRef.current
            ? animStateRef.current.totalDelta - animStateRef.current.appliedDelta
            : 0
        const totalDelta = remaining + delta

        if (animFrameRef.current !== null) {
            cancelAnimationFrame(animFrameRef.current)
            animFrameRef.current = null
        }

        const duration = 520
        const startPos = el.scrollLeft
        const startTime = performance.now()
        animStateRef.current = {
            startPos,
            totalDelta,
            appliedDelta: 0,
            startTime,
        }

        const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3)

        const tick = (now: number) => {
            const state = animStateRef.current
            const targetEl = trackRef.current
            if (!state || !targetEl) return

            const elapsed = now - state.startTime
            const progress = Math.min(1, elapsed / duration)
            const eased = easeOutCubic(progress)
            const currentDelta = state.totalDelta * eased
            state.appliedDelta = currentDelta

            let nextScrollLeft = state.startPos + currentDelta
            if (canLoop) {
                const singleSetWidth = targetEl.scrollWidth / 3
                if (singleSetWidth > 0) {
                    while (nextScrollLeft < singleSetWidth * 0.5) {
                        nextScrollLeft += singleSetWidth
                    }
                    while (nextScrollLeft >= singleSetWidth * 1.5) {
                        nextScrollLeft -= singleSetWidth
                    }
                }
            }

            isAdjustingRef.current = true
            targetEl.scrollLeft = nextScrollLeft
            requestAnimationFrame(() => {
                isAdjustingRef.current = false
            })

            if (progress < 1) {
                animFrameRef.current = requestAnimationFrame(tick)
            } else {
                animFrameRef.current = null
                animStateRef.current = null
            }
        }

        animFrameRef.current = requestAnimationFrame(tick)
    }

    return (
        <section className="space-y-4">
            {/* Section Header */}
            <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                    <div className="min-w-0">
                        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                            <h2 className="font-[k-medium] text-lg sm:text-xl tracking-tight text-[#1d1d1f] truncate">
                                {title}
                            </h2>
                            {!loading && books.length > 0 && (
                                <span className="font-[k-regular] text-xs text-[#86868b] shrink-0">
                                    {books.length} รายการ
                                </span>
                            )}
                            {actionLabel && onActionClick && (
                                <button
                                    type="button"
                                    onClick={onActionClick}
                                    className="font-[k-medium] text-xs text-blue-600 hover:text-blue-700 hover:underline cursor-pointer transition-colors shrink-0"
                                >
                                    {actionLabel}
                                </button>
                            )}
                        </div>
                        <p className="font-[k-light] text-xs text-[#86868b] truncate">
                            {subtitle}
                        </p>
                    </div>
                </div>
            </div>

            {/* Carousel Track with Left Arrow before first book & Right Arrow after last book */}
            {loading ? (
                <div className="flex items-center gap-2.5 sm:gap-3">
                    <div className="size-9 sm:size-10 rounded-full bg-white/70 border border-black/[0.05] shrink-0" />
                    <div className="flex gap-3 overflow-hidden flex-1">
                        {Array.from({ length: 5 }).map((_, i) => (
                            <div
                                key={i}
                                className="w-[172px] sm:w-[188px] lg:w-[198px] shrink-0 rounded-2xl bg-white p-2.5 border border-black/[0.04] shadow-2xs animate-pulse space-y-2"
                            >
                                <div className="aspect-[4/5] rounded-xl bg-black/[0.05]" />
                                <div className="h-3 bg-black/[0.06] rounded w-3/4" />
                                <div className="h-2.5 bg-black/[0.04] rounded w-1/2" />
                            </div>
                        ))}
                    </div>
                    <div className="size-9 sm:size-10 rounded-full bg-white/70 border border-black/[0.05] shrink-0" />
                </div>
            ) : books.length === 0 ? (
                <div className="rounded-3xl bg-white border border-black/[0.05] py-12 px-6 text-center shadow-2xs">
                    <div className="size-11 rounded-2xl bg-black/[0.04] text-[#86868b] flex items-center justify-center mx-auto mb-2.5">
                        <BookOpen className="size-5" />
                    </div>
                    <p className="font-[k-regular] text-sm text-[#86868b]">{emptyText}</p>
                </div>
            ) : (
                <div className="flex items-center gap-2 sm:gap-3">
                    {/* Left Arrow (อยู่ข้างหน้าหนังสือเล่มแรกสุด) */}
                    <button
                        type="button"
                        onClick={() => scrollByAmount("left")}
                        aria-label={`เลื่อน${title}ไปทางซ้าย`}
                        className="size-9 sm:size-10 rounded-full bg-white border border-black/[0.08] shadow-[0_4px_14px_rgba(0,0,0,0.08)] flex items-center justify-center text-[#1d1d1f] hover:bg-black/[0.03] hover:scale-105 active:scale-95 cursor-pointer transition-all shrink-0"
                    >
                        <ChevronLeft className="size-4 sm:size-5" />
                    </button>

                    {/* Infinite Circular Scrollable Carousel Track */}
                    <div
                        ref={trackRef}
                        onScroll={handleTrackScroll}
                        className="flex-1 min-w-0 flex gap-3 overflow-x-auto py-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                    >
                        {displayBooks.map(({ book, key }) => {
                            const availableCount = (book.copies || []).filter(
                                (c) => (c.status_cd || "").trim() === "in"
                            ).length
                            const callNo = formatCallNumber(book)

                            return (
                                <button
                                    key={key}
                                    type="button"
                                    onClick={() => onSelectBook(book)}
                                    className="w-[172px] sm:w-[188px] lg:w-[198px] shrink-0 group text-left rounded-2xl bg-white border border-black/[0.06] p-2.5 shadow-[0_2px_10px_rgba(0,0,0,0.03)] hover:shadow-[0_14px_30px_rgba(0,0,0,0.08)] hover:-translate-y-1 active:scale-[0.98] transition-all duration-300 cursor-pointer flex flex-col"
                                >
                                    {/* Cover Image */}
                                    <div className="relative aspect-[4/5] w-full overflow-hidden rounded-xl bg-[#f2f2f7] mb-2">
                                        <img
                                            src={resolveBookCoverUrl(book.has_cover, book.cover_path)}
                                            onError={(e) => {
                                                e.currentTarget.onerror = null
                                                e.currentTarget.src = "/cover.png"
                                            }}
                                            alt={book.title || "ปกหนังสือ"}
                                            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500 ease-out"
                                        />
                                        {showBorrowCount && typeof book.borrowCount === "number" && book.borrowCount > 0 && (
                                            <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-full bg-amber-500/95 backdrop-blur-md text-[9px] font-[k-medium] text-white shadow-xs inline-flex items-center gap-0.5">
                                                <Flame className="size-2.5" />
                                                <span>{book.borrowCount} ครั้ง</span>
                                            </span>
                                        )}
                                    </div>

                                    {/* Concise Info */}
                                    <div className="flex-1 flex flex-col justify-between gap-1 px-0.5">
                                        <div>
                                            <h3 className="font-[k-medium] text-[13px] leading-snug text-[#1d1d1f] line-clamp-1 group-hover:text-blue-600 transition-colors">
                                                {book.title || "ไม่มีชื่อเรื่อง"}
                                            </h3>
                                            <p className="font-[k-light] text-[11px] text-[#86868b] line-clamp-1 mt-0.5">
                                                {book.author || "-"}
                                            </p>
                                        </div>

                                        <div className="pt-1 border-t border-black/[0.05] flex items-center justify-between text-[10px]">
                                            <span className="font-[k-regular] text-[#86868b] truncate max-w-[82px]">
                                                {book.category}
                                            </span>
                                            <span className="inline-flex items-center gap-1 font-[k-medium] shrink-0">
                                                <span
                                                    className={cn(
                                                        "size-1.5 rounded-full",
                                                        availableCount > 0 ? "bg-emerald-500" : "bg-amber-500"
                                                    )}
                                                />
                                                <span className={availableCount > 0 ? "text-emerald-700" : "text-amber-700"}>
                                                    {availableCount > 0
                                                        ? `ว่าง ${availableCount}/${book.copyCount}`
                                                        : "ถูกยืมทั้งหมด"}
                                                </span>
                                            </span>
                                        </div>
                                    </div>
                                </button>
                            )
                        })}
                    </div>

                    {/* Right Arrow (อยู่ข้างหลังสุด) */}
                    <button
                        type="button"
                        onClick={() => scrollByAmount("right")}
                        aria-label={`เลื่อน${title}ไปทางขวา`}
                        className="size-9 sm:size-10 rounded-full bg-white border border-black/[0.08] shadow-[0_4px_14px_rgba(0,0,0,0.08)] flex items-center justify-center text-[#1d1d1f] hover:bg-black/[0.03] hover:scale-105 active:scale-95 cursor-pointer transition-all shrink-0"
                    >
                        <ChevronRight className="size-4 sm:size-5" />
                    </button>
                </div>
            )}
        </section>
    )
}

export default function LibraryPage() {
    const router = useRouter()

    const [books, setBooks] = useState<BookItem[]>([])
    const [loading, setLoading] = useState<boolean>(true)
    const [newArrivals, setNewArrivals] = useState<BookItem[]>([])
    const [popularBooks, setPopularBooks] = useState<BookItem[]>([])
    const [highlightsLoading, setHighlightsLoading] = useState<boolean>(true)
    const [searchQuery, setSearchQuery] = useState<string>("")
    const [debouncedSearch, setDebouncedSearch] = useState<string>("")
    const [currentPage, setCurrentPage] = useState<number>(1)
    const [totalBooks, setTotalBooks] = useState<number>(0)
    const [totalPages, setTotalPages] = useState<number>(1)

    // Centered Spotlight Search Modal & Suggestions State
    const [isSearchModalOpen, setIsSearchModalOpen] = useState<boolean>(false)
    const [modalSearchInput, setModalSearchInput] = useState<string>("")
    const [searchSuggestions, setSearchSuggestions] = useState<BookItem[]>([])
    const [suggestionsLoading, setSuggestionsLoading] = useState<boolean>(false)
    const [activeSuggestionIndex, setActiveSuggestionIndex] = useState<number>(-1)
    const searchModalInputRef = useRef<HTMLInputElement>(null)

    // Guide Modal State (opened when clicking 3D Book Model)
    const [isGuideOpen, setIsGuideOpen] = useState<boolean>(false)
    const bookPointerDownRef = useRef<{ x: number; y: number } | null>(null)

    // Detail Modal State
    const [selectedBook, setSelectedBook] = useState<BookItem | null>(null)
    const [bookDetail, setBookDetail] = useState<BookDetail | null>(null)
    const [detailLoading, setDetailLoading] = useState<boolean>(false)

    // Staff Auth State
    const [staffUser, setStaffUser] = useState<StaffTokenPayload | null>(null)

    // Borrow Modal & Scanner State
    const [isBorrowOpen, setIsBorrowOpen] = useState<boolean>(false)
    const [memberBarcodeInput, setMemberBarcodeInput] = useState<string>("")
    const [memberLoading, setMemberLoading] = useState<boolean>(false)
    const [memberError, setMemberError] = useState<string>("")
    const [borrowMember, setBorrowMember] = useState<BorrowMemberInfo | null>(null)

    const [bookBarcodeInput, setBookBarcodeInput] = useState<string>("")
    const [borrowLoading, setBorrowLoading] = useState<boolean>(false)
    const [borrowError, setBorrowError] = useState<string>("")
    const [sessionBorrows, setSessionBorrows] = useState<SessionBorrowedItem[]>([])

    const memberInputRef = useRef<HTMLInputElement>(null)
    const bookInputRef = useRef<HTMLInputElement>(null)

    // Return Modal & Scanner State
    const [isReturnOpen, setIsReturnOpen] = useState<boolean>(false)
    const [returnBarcodeInput, setReturnBarcodeInput] = useState<string>("")
    const [returnLookupLoading, setReturnLookupLoading] = useState<boolean>(false)
    const [returnSubmitLoading, setReturnSubmitLoading] = useState<boolean>(false)
    const [returnError, setReturnError] = useState<string>("")
    const [pendingReturns, setPendingReturns] = useState<ReturnPendingItem[]>([])
    const returnInputRef = useRef<HTMLInputElement>(null)

    // ตรวจสอบ JWT ของ Staff จาก localStorage
    useEffect(() => {
        if (typeof window === "undefined") return
        const token = localStorage.getItem("token")
        if (!token) {
            setStaffUser(null)
            return
        }
        try {
            const decoded = jwtDecode<StaffTokenPayload>(token)
            if (decoded?.exp && decoded.exp * 1000 < Date.now()) {
                localStorage.removeItem("token")
                setStaffUser(null)
                return
            }
            if (decoded?.userid) {
                setStaffUser(decoded)
            } else {
                setStaffUser(null)
            }
        } catch {
            setStaffUser(null)
        }
    }, [])

    const handleLogout = () => {
        if (typeof window !== "undefined") {
            localStorage.removeItem("token")
        }
        setStaffUser(null)
        setIsBorrowOpen(false)
        toast.success("ออกจากระบบเรียบร้อยแล้ว")
    }

    // Debounce search input
    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(searchQuery.trim())
            setCurrentPage(1)
        }, 250)
        return () => clearTimeout(timer)
    }, [searchQuery])

    const openSearchModal = useCallback(() => {
        setModalSearchInput(searchQuery)
        setActiveSuggestionIndex(-1)
        setIsSearchModalOpen(true)
    }, [searchQuery])

    const submitModalSearch = useCallback(
        (overrideQuery?: string) => {
            const finalQuery = (overrideQuery ?? modalSearchInput).trim()
            setSearchQuery(finalQuery)
            setIsSearchModalOpen(false)
        },
        [modalSearchInput]
    )

    // Focus input when centered search modal opens
    useEffect(() => {
        if (!isSearchModalOpen) return
        const timer = setTimeout(() => {
            searchModalInputRef.current?.focus()
            searchModalInputRef.current?.select()
        }, 40)
        return () => clearTimeout(timer)
    }, [isSearchModalOpen])

    // Keyboard shortcut Ctrl+K / Cmd+K to open centered search modal, Esc to close
    useEffect(() => {
        const handleGlobalKeyDown = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
                e.preventDefault()
                openSearchModal()
            } else if (e.key === "Escape") {
                if (isSearchModalOpen) setIsSearchModalOpen(false)
                if (isGuideOpen) setIsGuideOpen(false)
            }
        }
        window.addEventListener("keydown", handleGlobalKeyDown)
        return () => window.removeEventListener("keydown", handleGlobalKeyDown)
    }, [isSearchModalOpen, isGuideOpen, openSearchModal])

    // Live suggestions inside centered search modal
    useEffect(() => {
        if (!isSearchModalOpen) return
        const trimmed = modalSearchInput.trim()
        if (!trimmed) {
            setSearchSuggestions([])
            setSuggestionsLoading(false)
            setActiveSuggestionIndex(-1)
            return
        }

        let cancelled = false
        setSuggestionsLoading(true)
        const timer = setTimeout(async () => {
            try {
                const playbook = new PlayBook()
                const res = await playbook.getBooks({
                    page: 1,
                    limit: 6,
                    status: "เสร็จสิ้น",
                    opac: "Y",
                    search: trimmed,
                })
                if (cancelled) return
                const list: BookItem[] = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : []
                const filtered = list.filter((b) => b.opac_flg === "Y" && b.status === "เสร็จสิ้น")
                setSearchSuggestions(filtered)
                setActiveSuggestionIndex(-1)
            } catch (err) {
                if (!cancelled) {
                    console.error("Failed to fetch search suggestions:", err)
                    setSearchSuggestions([])
                }
            } finally {
                if (!cancelled) setSuggestionsLoading(false)
            }
        }, 200)

        return () => {
            cancelled = true
            clearTimeout(timer)
        }
    }, [isSearchModalOpen, modalSearchInput])

    const displayedSuggestions = modalSearchInput.trim()
        ? searchSuggestions
        : (popularBooks.length > 0 ? popularBooks : newArrivals).slice(0, 5)

    const fetchHighlights = useCallback(async () => {
        try {
            setHighlightsLoading(true)
            const playbook = new PlayBook()
            const res = await playbook.getLibraryHighlights(20)
            if (res?.success) {
                setNewArrivals(Array.isArray(res.newArrivals) ? res.newArrivals : [])
                setPopularBooks(Array.isArray(res.popularBooks) ? res.popularBooks : [])
            } else {
                setNewArrivals([])
                setPopularBooks([])
            }
        } catch (err) {
            console.error("Failed to fetch library highlights:", err)
            setNewArrivals([])
            setPopularBooks([])
        } finally {
            setHighlightsLoading(false)
        }
    }, [])

    const fetchBooks = useCallback(async () => {
        if (!debouncedSearch) {
            setLoading(false)
            return
        }
        try {
            setLoading(true)
            const playbook = new PlayBook()
            const res = await playbook.getBooks({
                page: currentPage,
                limit: ITEMS_PER_PAGE,
                status: "เสร็จสิ้น",
                opac: "Y",
                search: debouncedSearch,
            })

            const list: BookItem[] = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : []
            const filtered = list.filter(
                (b) => b.opac_flg === "Y" && b.status === "เสร็จสิ้น"
            )

            setBooks(filtered)
            setTotalBooks(typeof res?.total === "number" ? res.total : filtered.length)
            setTotalPages(typeof res?.totalPages === "number" ? res.totalPages : 1)
        } catch (err) {
            console.error("Failed to fetch library books:", err)
            setBooks([])
        } finally {
            setLoading(false)
        }
    }, [currentPage, debouncedSearch])

    useEffect(() => {
        fetchHighlights()
    }, [fetchHighlights])

    useEffect(() => {
        fetchBooks()
    }, [fetchBooks])

    const handleOpenBook = async (book: BookItem) => {
        setSelectedBook(book)
        setBookDetail(null)
        setDetailLoading(true)
        try {
            const playbook = new PlayBook()
            const res = await playbook.getBook(book.bibid)
            if (res?.success && res?.data) {
                setBookDetail(res.data)
            }
        } catch (err) {
            console.error("Failed to load book detail:", err)
        } finally {
            setDetailLoading(false)
        }
    }

    const activeDetail = bookDetail || selectedBook
    const detailCopies = bookDetail?.copies || selectedBook?.copies || []
    const detailAvailableCount = detailCopies.filter((c) => c.status_cd.trim() === "in").length

    // รีเซ็ตสถานะการยืมเมื่อเปิด Modal ใหม่ หรือเปลี่ยนผู้ยืม
    const resetBorrowSession = useCallback(() => {
        setMemberBarcodeInput("")
        setMemberError("")
        setMemberLoading(false)
        setBorrowMember(null)
        setBookBarcodeInput("")
        setBorrowError("")
        setBorrowLoading(false)
        setSessionBorrows([])
    }, [])

    const handleOpenBorrowModal = () => {
        if (!staffUser) {
            router.push("/login?redirect=/library")
            return
        }
        resetBorrowSession()
        setIsBorrowOpen(true)
    }

    const handleFinishBorrowModal = () => {
        const hadBorrows = sessionBorrows.length > 0
        setIsBorrowOpen(false)
        resetBorrowSession()
        if (hadBorrows) {
            fetchHighlights()
            fetchBooks()
        }
    }

    const handleSwitchMember = () => {
        resetBorrowSession()
        setTimeout(() => {
            memberInputRef.current?.focus()
        }, 40)
    }

    // จัดการ Auto-focus ให้เครื่องยิงบาร์โค้ดของจริงพร้อมยิงทันทีในแต่ละ Step
    useEffect(() => {
        if (!isBorrowOpen) return
        const timer = setTimeout(() => {
            if (!borrowMember) {
                memberInputRef.current?.focus()
            } else {
                bookInputRef.current?.focus()
            }
        }, 60)
        return () => clearTimeout(timer)
    }, [isBorrowOpen, borrowMember])

    // ป้องกันกรณีเผลอคลิกพื้นที่ว่างใน Modal แล้วยิงเครื่องสแกนบาร์โค้ด ให้ส่งตัวอักษรเข้าช่องสแกนอัตโนมัติ
    const handleBorrowModalKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
        if (e.ctrlKey || e.metaKey || e.altKey) return
        const active = document.activeElement
        if (active && (active.tagName === "INPUT" || active.tagName === "TEXTAREA")) return
        if (e.key.length === 1) {
            const targetInput = borrowMember ? bookInputRef.current : memberInputRef.current
            if (targetInput) {
                targetInput.focus()
            }
        }
    }

    // Step 1: ยิงบาร์โค้ดสมาชิก -> ค้นหา mbrid จาก member.barcode_nmbr
    const handleMemberScanSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        if (memberLoading) return

        const scanned = memberBarcodeInput.trim()
        if (!scanned) {
            memberInputRef.current?.focus()
            return
        }

        setMemberLoading(true)
        setMemberError("")
        try {
            const playbook = new PlayBook()
            const res = await playbook.getMemberByBarcode(scanned)
            if (res?.success && res?.member) {
                setBorrowMember(res.member)
                setMemberBarcodeInput("")
                setBorrowError("")
                toast.success(`พบสมาชิก: ${res.member.fullName} (mbrid: ${res.member.mbrid})`)
                setTimeout(() => {
                    bookInputRef.current?.focus()
                }, 50)
            } else {
                const msg = res?.message || `ไม่พบสมาชิกบาร์โค้ด "${scanned}"`
                setMemberError(msg)
                setMemberBarcodeInput("")
                toast.error(msg)
                setTimeout(() => memberInputRef.current?.focus(), 30)
            }
        } catch (err: any) {
            const msg = err?.response?.data?.message || `ไม่พบข้อมูลสมาชิกจากบาร์โค้ด "${scanned}"`
            setMemberError(msg)
            setMemberBarcodeInput("")
            toast.error(msg)
            setTimeout(() => memberInputRef.current?.focus(), 30)
        } finally {
            setMemberLoading(false)
        }
    }

    // Step 2: ยิงบาร์โค้ดหนังสือ -> เปลี่ยน biblio_copy.status_cd = 'out', due_back_dt, mbrid, staff_id
    const handleBookScanSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        if (!borrowMember || borrowLoading) return

        const scannedCopy = bookBarcodeInput.trim()
        if (!scannedCopy) {
            bookInputRef.current?.focus()
            return
        }

        setBorrowLoading(true)
        setBorrowError("")
        try {
            const playbook = new PlayBook()
            const res = await playbook.borrowBook({
                mbrid: borrowMember.mbrid,
                copyBarcode: scannedCopy,
            })

            if (res?.success && res?.borrow) {
                const borrowed: SessionBorrowedItem = res.borrow
                setSessionBorrows((prev) => [borrowed, ...prev])
                setBorrowMember((prev) =>
                    prev
                        ? {
                              ...prev,
                              activeBorrowCount:
                                  typeof borrowed.activeBorrowCount === "number"
                                      ? borrowed.activeBorrowCount
                                      : prev.activeBorrowCount + 1,
                          }
                        : prev
                )
                setBookBarcodeInput("")
                toast.success(`ยืม "${borrowed.title}" สำเร็จ • กำหนดคืน ${borrowed.due_back_dt}`)
                fetchHighlights()
                fetchBooks()
            } else {
                const msg = res?.message || "ไม่สามารถทำรายการยืมหนังสือเล่มนี้ได้"
                setBorrowError(msg)
                setBookBarcodeInput("")
                toast.error(msg)
            }
        } catch (err: any) {
            const msg = err?.response?.data?.message || "ไม่สามารถทำรายการยืมหนังสือเล่มนี้ได้"
            setBorrowError(msg)
            setBookBarcodeInput("")
            toast.error(msg)
        } finally {
            setBorrowLoading(false)
            setTimeout(() => {
                bookInputRef.current?.focus()
            }, 30)
        }
    }

    const limitedPrivileges = (borrowMember?.privileges || []).filter((p) => p.checkout_limit > 0)

    // ==================== Return Book (Hardware Barcode Scanner) ====================
    const resetReturnSession = useCallback(() => {
        setReturnBarcodeInput("")
        setReturnError("")
        setReturnLookupLoading(false)
        setReturnSubmitLoading(false)
        setPendingReturns([])
    }, [])

    const handleOpenReturnModal = () => {
        if (!staffUser) {
            router.push("/login?redirect=/library")
            return
        }
        resetReturnSession()
        setIsReturnOpen(true)
    }

    const handleCloseReturnModal = () => {
        setIsReturnOpen(false)
        resetReturnSession()
    }

    useEffect(() => {
        if (!isReturnOpen) return
        const timer = setTimeout(() => {
            returnInputRef.current?.focus()
        }, 60)
        return () => clearTimeout(timer)
    }, [isReturnOpen])

    const handleReturnModalKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
        if (e.ctrlKey || e.metaKey || e.altKey) return
        const active = document.activeElement
        if (active && (active.tagName === "INPUT" || active.tagName === "TEXTAREA")) return
        if (e.key.length === 1) {
            returnInputRef.current?.focus()
        }
    }

    const handleReturnScanSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        if (returnLookupLoading || returnSubmitLoading) return

        const scanned = returnBarcodeInput.trim()
        if (!scanned) {
            returnInputRef.current?.focus()
            return
        }

        if (pendingReturns.some((item) => item.barcode_nmbr === scanned)) {
            const msg = `บาร์โค้ด "${scanned}" อยู่ในรายการที่กำลังจะคืนแล้ว`
            setReturnError(msg)
            setReturnBarcodeInput("")
            toast.error(msg)
            setTimeout(() => returnInputRef.current?.focus(), 30)
            return
        }

        setReturnLookupLoading(true)
        setReturnError("")
        try {
            const playbook = new PlayBook()
            const res = await playbook.lookupReturnBook(scanned)
            if (res?.success && res?.item) {
                const item: ReturnPendingItem = res.item
                setPendingReturns((prev) => [item, ...prev])
                setReturnBarcodeInput("")
                toast.success(`เพิ่ม "${item.title}" เข้ารายการคืน`)
            } else {
                const msg = res?.message || `ไม่สามารถตรวจสอบบาร์โค้ด "${scanned}" ได้`
                setReturnError(msg)
                setReturnBarcodeInput("")
                toast.error(msg)
            }
        } catch (err: any) {
            const msg = err?.response?.data?.message || `ไม่สามารถตรวจสอบบาร์โค้ด "${scanned}" ได้`
            setReturnError(msg)
            setReturnBarcodeInput("")
            toast.error(msg)
        } finally {
            setReturnLookupLoading(false)
            setTimeout(() => returnInputRef.current?.focus(), 30)
        }
    }

    const handleRemovePendingReturn = (barcode: string) => {
        setPendingReturns((prev) => prev.filter((item) => item.barcode_nmbr !== barcode))
        setTimeout(() => returnInputRef.current?.focus(), 30)
    }

    const handleCommitReturn = async () => {
        if (pendingReturns.length === 0 || returnSubmitLoading) return

        setReturnSubmitLoading(true)
        setReturnError("")
        try {
            const playbook = new PlayBook()
            const barcodes = pendingReturns.map((item) => item.barcode_nmbr)
            const res = await playbook.returnBooks(barcodes)
            if (res?.success) {
                toast.success(res.message || `คืนหนังสือขึ้นชั้นเรียบร้อยแล้ว ${barcodes.length} เล่ม`)
                setIsReturnOpen(false)
                resetReturnSession()
                fetchHighlights()
                fetchBooks()
            } else {
                const msg = res?.message || "ไม่สามารถบันทึกการคืนหนังสือได้"
                setReturnError(msg)
                toast.error(msg)
            }
        } catch (err: any) {
            const msg = err?.response?.data?.message || "ไม่สามารถบันทึกการคืนหนังสือได้"
            setReturnError(msg)
            toast.error(msg)
        } finally {
            setReturnSubmitLoading(false)
        }
    }

    return (
        <div className="min-h-screen bg-[#f5f5f7] text-[#1d1d1f] selection:bg-blue-500/15">
            <Toaster position="top-center" richColors />

            {/* Dynamic Island Floating Header (White Frosted Glass) */}
            <header className="sticky top-3 z-30 flex justify-center px-4 pointer-events-none">
                <motion.div
                    initial={{ y: -24, opacity: 0, scale: 0.96 }}
                    animate={{ y: 0, opacity: 1, scale: 1 }}
                    transition={{ type: "spring", stiffness: 320, damping: 26 }}
                    className="pointer-events-auto flex items-center gap-2 sm:gap-2.5 px-2.5 py-2 rounded-full bg-white/75 backdrop-blur-2xl text-[#1d1d1f] shadow-[0_8px_30px_rgba(0,0,0,0.08)] border border-black/[0.08] max-w-full transition-colors"
                >

                    <div className="flex items-center gap-2 px-1 min-w-0">
                        <h1 className="font-[k-medium] text-xs sm:text-sm tracking-tight text-[#1d1d1f] truncate">
                            โรงเรียนวัดห้วยแก้ว
                        </h1>
                    </div>

                    <div className="h-4 w-px bg-black/10 shrink-0" />

                    {/* Search Trigger inside Dynamic Island */}
                    <div className="relative flex items-center">
                        <button
                            type="button"
                            onClick={openSearchModal}
                            className={cn(
                                "h-8 w-32 sm:w-52 pl-8 rounded-full bg-black/[0.05] hover:bg-black/[0.09] text-xs font-[k-regular] text-left outline-none ring-1 ring-transparent hover:ring-black/10 transition-all duration-200 flex items-center justify-between cursor-pointer",
                                searchQuery ? "pr-7 text-[#1d1d1f]" : "pr-3 text-[#86868b]"
                            )}
                        >
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-[#86868b] pointer-events-none" />
                            <span className="truncate">
                                {searchQuery || "ค้นหาหนังสือ..."}
                            </span>
                            {!searchQuery && (
                                <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded bg-white/80 border border-black/[0.08] text-[10px] font-mono text-[#86868b]">
                                    ⌘K
                                </kbd>
                            )}
                        </button>
                        {searchQuery && (
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation()
                                    setSearchQuery("")
                                }}
                                aria-label="ล้างคำค้นหา"
                                className="absolute right-2 top-1/2 -translate-y-1/2 text-[#86868b] hover:text-[#1d1d1f] cursor-pointer"
                            >
                                <X className="size-3.5" />
                            </button>
                        )}
                    </div>

                    <div className="h-4 w-px bg-black/10 shrink-0" />

                    {/* Right Side: Staff Login or Borrow Action */}
                    {staffUser ? (
                        <div className="flex items-center gap-1.5 shrink-0">
                            {Number(staffUser.role) === 1 && (
                                <button
                                    type="button"
                                    onClick={() => router.push("/dashboard")}
                                    className="h-8 px-3.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-[k-medium] inline-flex items-center gap-1.5 shadow-xs cursor-pointer transition-all active:scale-95"
                                >
                                    <LayoutDashboard className="size-3.5" />
                                    <span>Dashboard</span>
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={handleOpenBorrowModal}
                                className="h-8 px-3.5 rounded-full bg-[#1d1d1f] hover:bg-black/80 text-white text-xs font-[k-medium] inline-flex items-center gap-1.5 shadow-xs cursor-pointer transition-all active:scale-95"
                            >
                                <Barcode className="size-3.5" />
                                <span>ยืมหนังสือ</span>
                            </button>
                            <button
                                type="button"
                                onClick={handleOpenReturnModal}
                                className="h-8 px-3.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-[k-medium] inline-flex items-center gap-1.5 shadow-xs cursor-pointer transition-all active:scale-95"
                            >
                                <BookCheck className="size-3.5" />
                                <span>คืนหนังสือ</span>
                            </button>
                            <button
                                type="button"
                                onClick={handleLogout}
                                title={`ออกจากระบบ (${staffUser.first_name || staffUser.username})`}
                                className="size-8 rounded-full bg-black/[0.05] hover:bg-red-50 text-[#86868b] hover:text-red-600 inline-flex items-center justify-center cursor-pointer transition-colors"
                            >
                                <LogOut className="size-3.5" />
                            </button>
                        </div>
                    ) : (
                        <button
                            type="button"
                            onClick={() => router.push("/login?redirect=/library")}
                            className="h-8 px-3.5 rounded-full bg-black/[0.06] hover:bg-black/[0.1] text-[#1d1d1f] text-xs font-[k-medium] inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                        >
                            <LogIn className="size-3.5" />
                            <span>เข้าสู่ระบบ</span>
                        </button>
                    )}
                </motion.div>
            </header>

            {/* Centered Spotlight Search Modal with Live Suggestions */}
            <AnimatePresence>
                {isSearchModalOpen && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.18 }}
                        onClick={() => setIsSearchModalOpen(false)}
                        className="fixed inset-0 z-50 bg-black/35 backdrop-blur-sm flex items-start justify-center pt-[13vh] sm:pt-[16vh] px-4"
                    >
                        <motion.div
                            initial={{ opacity: 0, y: -12, scale: 0.97 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: -8, scale: 0.97 }}
                            transition={{ type: "spring", stiffness: 360, damping: 28 }}
                            onClick={(e) => e.stopPropagation()}
                            className="w-full max-w-xl rounded-3xl bg-white/95 backdrop-blur-2xl border border-black/[0.08] shadow-[0_24px_80px_rgba(0,0,0,0.22)] overflow-hidden"
                        >
                            {/* Centered Search Input */}
                            <div className="relative flex items-center px-4 py-3.5">
                                <Search className="size-5 text-[#86868b] shrink-0 mr-3" />
                                <input
                                    ref={searchModalInputRef}
                                    type="text"
                                    value={modalSearchInput}
                                    onChange={(e) => setModalSearchInput(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === "ArrowDown") {
                                            e.preventDefault()
                                            if (displayedSuggestions.length > 0) {
                                                setActiveSuggestionIndex((prev) =>
                                                    prev < displayedSuggestions.length - 1 ? prev + 1 : 0
                                                )
                                            }
                                        } else if (e.key === "ArrowUp") {
                                            e.preventDefault()
                                            if (displayedSuggestions.length > 0) {
                                                setActiveSuggestionIndex((prev) =>
                                                    prev > 0 ? prev - 1 : displayedSuggestions.length - 1
                                                )
                                            }
                                        } else if (e.key === "Enter") {
                                            e.preventDefault()
                                            if (
                                                activeSuggestionIndex >= 0 &&
                                                displayedSuggestions[activeSuggestionIndex]
                                            ) {
                                                const picked = displayedSuggestions[activeSuggestionIndex]
                                                setIsSearchModalOpen(false)
                                                handleOpenBook(picked)
                                            } else {
                                                submitModalSearch()
                                            }
                                        } else if (e.key === "Escape") {
                                            setIsSearchModalOpen(false)
                                        }
                                    }}
                                    placeholder="ค้นหาชื่อหนังสือ, ผู้แต่ง, เลขเรียกหนังสือ..."
                                    className="flex-1 bg-transparent text-base sm:text-lg font-[k-regular] text-[#1d1d1f] placeholder:text-[#86868b] outline-none"
                                />
                                {modalSearchInput && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setModalSearchInput("")
                                            searchModalInputRef.current?.focus()
                                        }}
                                        aria-label="ล้างข้อความ"
                                        className="p-1.5 rounded-full text-[#86868b] hover:text-[#1d1d1f] hover:bg-black/[0.06] cursor-pointer transition-colors mr-1.5"
                                    >
                                        <X className="size-4" />
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onClick={() => setIsSearchModalOpen(false)}
                                    className="px-2 py-1 rounded-lg bg-black/[0.05] hover:bg-black/[0.09] text-[11px] font-mono text-[#6e6e73] cursor-pointer transition-colors shrink-0"
                                >
                                    ESC
                                </button>
                            </div>

                            {/* Suggestions Dropdown Below Input */}
                            <div className="border-t border-black/[0.06] max-h-[55vh] overflow-y-auto">
                                <div className="px-4 pt-2.5 pb-1.5 flex items-center justify-between">
                                    <span className="text-[11px] font-[k-medium] text-[#86868b]">
                                        {modalSearchInput.trim() ? "ผลการค้นหาที่แนะนำ" : "หนังสือแนะนำ"}
                                    </span>
                                    {suggestionsLoading && (
                                        <Loader2 className="size-3.5 animate-spin text-[#86868b]" />
                                    )}
                                </div>

                                {suggestionsLoading && displayedSuggestions.length === 0 ? (
                                    <div className="px-4 py-6 text-center text-xs font-[k-regular] text-[#86868b]">
                                        กำลังค้นหา...
                                    </div>
                                ) : displayedSuggestions.length === 0 ? (
                                    <div className="px-4 py-6 text-center text-xs font-[k-regular] text-[#86868b]">
                                        ไม่พบหนังสือที่ตรงกับ &ldquo;{modalSearchInput.trim()}&rdquo;
                                    </div>
                                ) : (
                                    <div className="px-2 pb-2 space-y-0.5">
                                        {displayedSuggestions.map((book, idx) => {
                                            const copies = book.copies || []
                                            const availCount = copies.filter(
                                                (c) => c.status_cd.trim() === "in"
                                            ).length
                                            const callNo = formatCallNumber(book)
                                            const isHighlighted = idx === activeSuggestionIndex

                                            return (
                                                <button
                                                    key={book.bibid}
                                                    type="button"
                                                    onMouseEnter={() => setActiveSuggestionIndex(idx)}
                                                    onClick={() => {
                                                        setIsSearchModalOpen(false)
                                                        handleOpenBook(book)
                                                    }}
                                                    className={cn(
                                                        "w-full flex items-center gap-3 px-2.5 py-2 rounded-2xl text-left transition-colors cursor-pointer",
                                                        isHighlighted
                                                            ? "bg-blue-50/90"
                                                            : "hover:bg-black/[0.04]"
                                                    )}
                                                >
                                                    <div className="w-9 h-12 rounded-lg overflow-hidden bg-[#f2f2f7] shrink-0 border border-black/[0.06]">
                                                        <img
                                                            src={resolveBookCoverUrl(
                                                                book.has_cover,
                                                                book.cover_path
                                                            )}
                                                            onError={(e) => {
                                                                e.currentTarget.onerror = null
                                                                e.currentTarget.src = "/cover.png"
                                                            }}
                                                            alt={book.title || "ปกหนังสือ"}
                                                            className="w-full h-full object-cover"
                                                        />
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <p className="font-[k-medium] text-sm text-[#1d1d1f] truncate">
                                                            {book.title || "ไม่มีชื่อเรื่อง"}
                                                        </p>
                                                        <p className="font-[k-regular] text-xs text-[#6e6e73] truncate">
                                                            {book.author || "ไม่ระบุผู้แต่ง"}
                                                            {callNo !== "-" ? ` · ${callNo}` : ""}
                                                        </p>
                                                    </div>
                                                    <span
                                                        className={cn(
                                                            "px-2 py-0.5 rounded-full text-[10px] font-[k-medium] shrink-0",
                                                            availCount > 0
                                                                ? "bg-emerald-50 text-emerald-700"
                                                                : "bg-amber-50 text-amber-700"
                                                        )}
                                                    >
                                                        {availCount > 0 ? `ว่าง ${availCount}` : "ถูกยืม"}
                                                    </span>
                                                </button>
                                            )
                                        })}
                                    </div>
                                )}

                                {modalSearchInput.trim() && (
                                    <div className="border-t border-black/[0.06] p-2 bg-black/[0.015]">
                                        <button
                                            type="button"
                                            onClick={() => submitModalSearch()}
                                            className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-black/[0.05] text-xs font-[k-medium] text-blue-600 cursor-pointer transition-colors"
                                        >
                                            <span className="truncate">
                                                ดูผลการค้นหาทั้งหมดสำหรับ &ldquo;{modalSearchInput.trim()}&rdquo;
                                            </span>
                                            <span className="text-[11px] font-mono text-[#86868b] shrink-0 ml-2">
                                                Enter ↵
                                            </span>
                                        </button>
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Main Content */}
            <main className="max-w-6xl mx-auto px-6 sm:px-12 lg:px-16 py-6 sm:py-8 space-y-10">
                {debouncedSearch ? (
                    <>
                        {/* Search Results Title Bar */}
                        <motion.div
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.35, ease: "easeOut" }}
                            className="flex items-baseline justify-between mb-5"
                        >
                            <div className="flex items-center gap-2.5">
                                <h2 className="font-[k-medium] text-xl sm:text-2xl tracking-tight text-[#1d1d1f]">
                                    ผลการค้นหา &ldquo;{debouncedSearch}&rdquo;
                                </h2>
                                <button
                                    type="button"
                                    onClick={() => setSearchQuery("")}
                                    className="px-2.5 py-0.5 rounded-full bg-black/[0.06] hover:bg-black/[0.1] text-xs font-[k-regular] text-[#515154] cursor-pointer"
                                >
                                    ล้างคำค้นหา
                                </button>
                            </div>
                            <span className="font-[k-regular] text-xs sm:text-sm text-[#86868b]">
                                {totalBooks.toLocaleString()} รายการ
                            </span>
                        </motion.div>

                        {/* Search Grid: 4 Columns */}
                        {loading ? (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                                {Array.from({ length: 8 }).map((_, i) => (
                                    <div
                                        key={i}
                                        className="rounded-2xl bg-white p-3 border border-black/[0.04] shadow-2xs animate-pulse space-y-2.5"
                                    >
                                        <div className="aspect-[4/5] rounded-xl bg-black/[0.05]" />
                                        <div className="h-3.5 bg-black/[0.06] rounded w-3/4" />
                                        <div className="h-3 bg-black/[0.04] rounded w-1/2" />
                                    </div>
                                ))}
                            </div>
                        ) : books.length === 0 ? (
                            <motion.div
                                initial={{ opacity: 0, scale: 0.98 }}
                                animate={{ opacity: 1, scale: 1 }}
                                transition={{ duration: 0.3, ease: "easeOut" }}
                                className="rounded-3xl bg-white border border-black/[0.05] py-16 px-6 text-center shadow-2xs"
                            >
                                <div className="size-12 rounded-2xl bg-black/[0.04] text-[#86868b] flex items-center justify-center mx-auto mb-3">
                                    <BookOpen className="size-6" />
                                </div>
                                <p className="font-[k-medium] text-base text-[#1d1d1f]">
                                    ไม่พบรายการหนังสือ
                                </p>
                                <p className="font-[k-light] text-sm text-[#86868b] mt-1">
                                    ลองเปลี่ยนคำค้นหาใหม่อีกครั้ง
                                </p>
                            </motion.div>
                        ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                                {books.map((book, idx) => {
                                    const availableCount = (book.copies || []).filter((c) => (c.status_cd || "").trim() === "in").length
                                    const callNo = formatCallNumber(book)

                                    return (
                                        <motion.button
                                            key={book.bibid}
                                            type="button"
                                            initial={{ opacity: 0, y: 14, scale: 0.98 }}
                                            animate={{ opacity: 1, y: 0, scale: 1 }}
                                            transition={{
                                                duration: 0.35,
                                                delay: Math.min(idx * 0.03, 0.3),
                                                ease: [0.22, 1, 0.36, 1],
                                            }}
                                            whileHover={{ y: -4 }}
                                            whileTap={{ scale: 0.98 }}
                                            onClick={() => handleOpenBook(book)}
                                            className="group text-left rounded-2xl bg-white border border-black/[0.06] p-3 shadow-[0_2px_10px_rgba(0,0,0,0.03)] hover:shadow-[0_14px_30px_rgba(0,0,0,0.08)] transition-shadow duration-300 cursor-pointer flex flex-col"
                                        >
                                            <div className="relative aspect-[4/5] w-full overflow-hidden rounded-xl bg-[#f2f2f7] mb-2.5">
                                                <img
                                                    src={resolveBookCoverUrl(book.has_cover, book.cover_path)}
                                                    onError={(e) => {
                                                        e.currentTarget.onerror = null
                                                        e.currentTarget.src = "/cover.png"
                                                    }}
                                                    alt={book.title || "ปกหนังสือ"}
                                                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500 ease-out"
                                                />
                                                {callNo !== "-" && (
                                                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-white/90 backdrop-blur-md text-[10px] font-mono font-medium text-[#1d1d1f] shadow-xs">
                                                        {callNo}
                                                    </span>
                                                )}
                                            </div>

                                            <div className="flex-1 flex flex-col justify-between gap-1.5 px-0.5">
                                                <div>
                                                    <h3 className="font-[k-medium] text-sm leading-snug text-[#1d1d1f] line-clamp-1 group-hover:text-blue-600 transition-colors">
                                                        {book.title || "ไม่มีชื่อเรื่อง"}
                                                    </h3>
                                                    <p className="font-[k-light] text-xs text-[#86868b] line-clamp-1 mt-0.5">
                                                        {book.author || "-"}
                                                    </p>
                                                </div>

                                                <div className="pt-1.5 border-t border-black/[0.05] flex items-center justify-between text-[11px]">
                                                    <span className="font-[k-regular] text-[#86868b] truncate max-w-[110px]">
                                                        {book.category}
                                                    </span>
                                                    <span className="inline-flex items-center gap-1.5 font-[k-medium] shrink-0">
                                                        <span
                                                            className={cn(
                                                                "size-1.5 rounded-full",
                                                                availableCount > 0 ? "bg-emerald-500" : "bg-amber-500"
                                                            )}
                                                        />
                                                        <span className={availableCount > 0 ? "text-emerald-700" : "text-amber-700"}>
                                                            {availableCount > 0
                                                                ? `ว่าง ${availableCount}/${book.copyCount}`
                                                                : "ถูกยืมทั้งหมด"}
                                                        </span>
                                                    </span>
                                                </div>
                                            </div>
                                        </motion.button>
                                    )
                                })}
                            </div>
                        )}

                        {/* Pagination */}
                        {totalPages > 1 && (
                            <div className="mt-10 flex items-center justify-center gap-2">
                                <button
                                    type="button"
                                    disabled={currentPage <= 1}
                                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                                    className="h-9 px-3.5 rounded-full bg-white border border-black/[0.08] text-xs font-[k-medium] flex items-center gap-1 hover:bg-black/[0.03] disabled:opacity-40 disabled:pointer-events-none cursor-pointer transition-colors"
                                >
                                    <ChevronLeft className="size-4" />
                                    <span>ก่อนหน้า</span>
                                </button>
                                <span className="px-3 text-xs font-mono text-[#86868b]">
                                    {currentPage} / {totalPages}
                                </span>
                                <button
                                    type="button"
                                    disabled={currentPage >= totalPages}
                                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                                    className="h-9 px-3.5 rounded-full bg-white border border-black/[0.08] text-xs font-[k-medium] flex items-center gap-1 hover:bg-black/[0.03] disabled:opacity-40 disabled:pointer-events-none cursor-pointer transition-colors"
                                >
                                    <span>ถัดไป</span>
                                    <ChevronRight className="size-4" />
                                </button>
                            </div>
                        )}
                    </>
                ) : (
                    <>
                        {/* Carousel 1: หนังสือเข้าใหม่ 20 รายการล่าสุด */}
                        <BookCarouselSection
                            title="หนังสือเข้าใหม่"
                            subtitle=""
                            icon={<Sparkles className="size-4.5 text-blue-600" />}
                            books={newArrivals}
                            loading={highlightsLoading}
                            emptyText="ยังไม่มีรายการหนังสือเข้าใหม่ในขณะนี้"
                            actionLabel="รายการหนังสือทั้งหมด"
                            onActionClick={() => router.push("/curriculum")}
                            onSelectBook={handleOpenBook}
                        />

                        {/* Carousel 2: หนังสือยอดนิยม 20 รายการจาก biblio_status_hist */}
                        <BookCarouselSection
                            title="หนังสือยอดนิยม"
                            subtitle=""
                            icon={<Flame className="size-4.5 text-amber-500" />}
                            books={popularBooks}
                            loading={highlightsLoading}
                            emptyText="ยังไม่มีประวัติการยืมหนังสือในขณะนี้"
                            showBorrowCount
                            onSelectBook={handleOpenBook}
                        />
                    </>
                )}
            </main>

            {/* Book Detail Modal (Apple-style Clean Modal) */}
            <Dialog
                open={!!selectedBook}
                onOpenChange={(open) => {
                    if (!open) {
                        setSelectedBook(null)
                        setBookDetail(null)
                    }
                }}
            >
                <DialogContent className="sm:max-w-2xl max-h-[88vh] overflow-y-auto rounded-3xl bg-white text-[#1d1d1f] border border-black/[0.08] p-0 shadow-2xl">
                    {activeDetail && (
                        <div className="p-6 sm:p-7 space-y-6">
                            {/* Top Book Overview */}
                            <div className="flex flex-col sm:flex-row gap-5 pr-6">
                                <div className="w-32 sm:w-36 aspect-[3/4] rounded-2xl overflow-hidden bg-[#f2f2f7] shrink-0 mx-auto sm:mx-0 shadow-sm border border-black/[0.05]">
                                    <img
                                        src={resolveBookCoverUrl(
                                            bookDetail?.has_cover ?? selectedBook?.has_cover,
                                            bookDetail?.cover_path ?? selectedBook?.cover_path
                                        )}
                                        onError={(e) => {
                                            e.currentTarget.onerror = null
                                            e.currentTarget.src = "/cover.png"
                                        }}
                                        alt={activeDetail.title || "ปกหนังสือ"}
                                        className="w-full h-full object-cover"
                                    />
                                </div>

                                <div className="flex-1 min-w-0 space-y-2.5 text-center sm:text-left">
                                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                                        <span className="px-2.5 py-0.5 rounded-full bg-black/[0.05] text-[11px] font-[k-medium] text-[#1d1d1f]">
                                            {bookDetail?.material || selectedBook?.category || "หนังสือ"}
                                        </span>
                                        {bookDetail?.collection && (
                                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-50 text-[11px] font-[k-medium] text-blue-700">
                                                <MapPin className="size-3" />
                                                {bookDetail.collection}
                                            </span>
                                        )}
                                    </div>

                                    <DialogTitle className="font-[k-medium] text-xl sm:text-2xl leading-snug text-[#1d1d1f]">
                                        {activeDetail.title || "ไม่มีชื่อเรื่อง"}
                                    </DialogTitle>

                                    <p className="font-[k-regular] text-sm text-[#86868b]">
                                        {activeDetail.author || "-"}
                                    </p>

                                    <div className="pt-1 flex items-center justify-center sm:justify-start gap-2">
                                        <span
                                            className={cn(
                                                "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-[k-medium]",
                                                detailAvailableCount > 0
                                                    ? "bg-emerald-50 text-emerald-700"
                                                    : "bg-amber-50 text-amber-700"
                                            )}
                                        >
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* Concise Metadata Grid */}
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-2xl bg-[#f5f5f7] p-4 text-xs">
                                <div>
                                    <span className="text-[#86868b] font-[k-light] block">เลขเรียกหนังสือ</span>
                                    <span className="font-mono font-medium text-[#1d1d1f] mt-0.5 block">
                                        {bookDetail?.marc?.deweyCallNumber || formatCallNumber(activeDetail)}
                                    </span>
                                </div>
                                <div>
                                    <span className="text-[#86868b] font-[k-light] block">ISBN</span>
                                    <span className="font-mono font-medium text-[#1d1d1f] mt-0.5 block">
                                        {bookDetail?.marc?.isbn || selectedBook?.isbn || "-"}
                                    </span>
                                </div>
                                <div>
                                    <span className="text-[#86868b] font-[k-light] block">สำนักพิมพ์ / ปี</span>
                                    <span className="font-[k-regular] text-[#1d1d1f] mt-0.5 block truncate">
                                        {[bookDetail?.marc?.publisher, bookDetail?.marc?.publicationYear].filter(Boolean).join(" ") || "-"}
                                    </span>
                                </div>
                                <div>
                                    <span className="text-[#86868b] font-[k-light] block">ลักษณะกายภาพ</span>
                                    <span className="font-[k-regular] text-[#1d1d1f] mt-0.5 block truncate">
                                        {[bookDetail?.marc?.physicalExtent, bookDetail?.marc?.physicalSize].filter(Boolean).join(" • ") || "-"}
                                    </span>
                                </div>
                            </div>

                            {bookDetail?.marc?.summary && (
                                <div className="text-xs font-[k-light] text-[#515154] leading-relaxed bg-[#f5f5f7]/60 rounded-2xl p-4">
                                    {bookDetail.marc.summary}
                                </div>
                            )}

                            {/* Copies List */}
                            <div className="space-y-3">
                                <div className="flex items-center justify-between">
                                    <h4 className="font-[k-medium] text-sm text-[#1d1d1f]">
                                        รายการตัวเล่ม ({detailCopies.length})
                                    </h4>
                                    {detailLoading && (
                                        <Loader2 className="size-4 animate-spin text-[#86868b]" />
                                    )}
                                </div>

                                {detailCopies.length === 0 ? (
                                    <div className="rounded-2xl border border-black/[0.06] py-6 text-center text-xs text-[#86868b] font-[k-light]">
                                        ไม่มีข้อมูลตัวเล่ม
                                    </div>
                                ) : (
                                    <div className="divide-y divide-black/[0.06] rounded-2xl border border-black/[0.06] overflow-hidden bg-white">
                                        {detailCopies.map((copy, idx) => {
                                            const isAvailable = copy.status_cd.trim() === "in"
                                            const dueStr = copy.due_back_dt
                                                ? String(copy.due_back_dt).slice(0, 10)
                                                : null
                                            return (
                                                <motion.div
                                                    key={copy.copyid}
                                                    initial={{ opacity: 0, x: -6 }}
                                                    animate={{ opacity: 1, x: 0 }}
                                                    transition={{ duration: 0.22, delay: Math.min(idx * 0.03, 0.25) }}
                                                    className="px-4 py-3 flex items-center justify-between gap-3 text-xs hover:bg-[#f5f5f7]/60 transition-colors"
                                                >
                                                    <div className="flex items-center gap-3 min-w-0">
                                                        <span className="px-2 py-0.5 rounded-md bg-[#f5f5f7] font-mono font-medium text-[#1d1d1f] shrink-0">
                                                            ฉบับที่ {copy.copyid}
                                                        </span>
                                                        <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-[#1d1d1f] truncate">
                                                            <Barcode className="size-3.5 text-[#86868b] shrink-0" />
                                                            {copy.barcode_nmbr}
                                                        </span>
                                                        {copy.copy_desc && (
                                                            <span className="font-[k-light] text-[#86868b] truncate hidden sm:inline">
                                                                {copy.copy_desc}
                                                            </span>
                                                        )}
                                                    </div>

                                                    <div className="flex items-center gap-2 shrink-0">
                                                        {!isAvailable && dueStr && (
                                                            <span className="hidden sm:inline font-mono text-[11px] text-[#86868b]">
                                                                กำหนดคืน {dueStr}
                                                            </span>
                                                        )}
                                                        <span
                                                            className={cn(
                                                                "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-[k-medium] shrink-0",
                                                                isAvailable
                                                                    ? "bg-emerald-50 text-emerald-700"
                                                                    : "bg-amber-50 text-amber-700"
                                                            )}
                                                        >
                                                            <span
                                                                className={cn(
                                                                    "size-1.5 rounded-full",
                                                                    isAvailable ? "bg-emerald-500" : "bg-amber-500"
                                                                )}
                                                            />
                                                            {isAvailable ? "อยู่บนชั้น" : "ถูกยืม"}
                                                        </span>
                                                    </div>
                                                </motion.div>
                                            )
                                        })}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </DialogContent>
            </Dialog>

            {/* Borrow Modal (Hardware Barcode Scanner Workflow) */}
            <Dialog
                open={isBorrowOpen}
                onOpenChange={(open) => {
                    if (!open) {
                        handleFinishBorrowModal()
                    } else {
                        setIsBorrowOpen(true)
                    }
                }}
            >
                <DialogContent
                    initialFocus={memberInputRef}
                    onKeyDown={handleBorrowModalKeyDown}
                    className="sm:max-w-xl max-h-[88vh] overflow-y-auto rounded-3xl bg-white text-[#1d1d1f] border border-black/[0.08] p-0 shadow-2xl"
                >
                    <div className="p-6 sm:p-7 space-y-5">
                        {/* Header */}
                        <div className="flex items-start justify-between gap-4 pr-6">
                            <div>
                                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-50 text-[11px] font-[k-medium] text-blue-700 mb-2">
                                    <Barcode className="size-3.5" />
                                    <span>ระบบยืมหนังสือด้วยเครื่องสแกนบาร์โค้ด</span>
                                </div>
                                <DialogTitle className="font-[k-medium] text-xl text-[#1d1d1f]">
                                    {borrowMember ? "สแกนบาร์โค้ดหนังสือเพื่อยืม" : "สแกนบัตรสมาชิกผู้ยืม"}
                                </DialogTitle>
                                <p className="font-[k-light] text-xs text-[#86868b] mt-0.5">
                                    {borrowMember
                                        ? "ยิงบาร์โค้ดหนังสือได้ต่อเนื่องหลายเล่ม เมื่อครบแล้วกดปุ่มเสร็จสิ้น"
                                        : "ขั้นตอนที่ 1: ใช้เครื่องยิงบาร์โค้ดยิงรหัสสมาชิก (member.barcode_nmbr)"}
                                </p>
                            </div>
                        </div>

                        {/* Step Indicator */}
                        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[#f5f5f7] p-1.5 text-xs">
                            <div
                                className={cn(
                                    "flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl font-[k-medium] transition-all",
                                    !borrowMember
                                        ? "bg-white text-[#1d1d1f] shadow-2xs"
                                        : "text-emerald-700"
                                )}
                            >
                                {borrowMember ? (
                                    <CheckCircle2 className="size-3.5 text-emerald-600 shrink-0" />
                                ) : (
                                    <span className="size-4 rounded-full bg-[#1d1d1f] text-white text-[10px] inline-flex items-center justify-center shrink-0">
                                        1
                                    </span>
                                )}
                                <span className="truncate">1. ยิงบาร์โค้ดผู้ยืม</span>
                            </div>
                            <div
                                className={cn(
                                    "flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl font-[k-medium] transition-all",
                                    borrowMember
                                        ? "bg-white text-[#1d1d1f] shadow-2xs"
                                        : "text-[#86868b]"
                                )}
                            >
                                <span
                                    className={cn(
                                        "size-4 rounded-full text-[10px] inline-flex items-center justify-center shrink-0",
                                        borrowMember
                                            ? "bg-[#1d1d1f] text-white"
                                            : "bg-black/10 text-[#86868b]"
                                    )}
                                >
                                    2
                                </span>
                                <span className="truncate">2. ยิงบาร์โค้ดหนังสือ</span>
                            </div>
                        </div>

                        {/* STEP 1: Scan Member Barcode */}
                        {!borrowMember ? (
                            <form onSubmit={handleMemberScanSubmit} className="space-y-3">
                                <div className="rounded-2xl border-2 border-dashed border-blue-200 bg-blue-50/40 p-5 space-y-3">
                                    <div className="flex items-center justify-between text-xs">
                                        <label
                                            htmlFor="member-barcode-scanner"
                                            className="font-[k-medium] text-[#1d1d1f] inline-flex items-center gap-1.5"
                                        >
                                            <Barcode className="size-4 text-blue-600" />
                                            บาร์โค้ดสมาชิก (barcode_nmbr)
                                        </label>
                                        <span className="inline-flex items-center gap-1 text-[11px] font-[k-regular] text-emerald-700">
                                            <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                            พร้อมรับสัญญาณเครื่องสแกน
                                        </span>
                                    </div>

                                    <div className="flex gap-2">
                                        <input
                                            ref={memberInputRef}
                                            id="member-barcode-scanner"
                                            type="text"
                                            value={memberBarcodeInput}
                                            onChange={(e) => {
                                                setMemberBarcodeInput(e.target.value)
                                                if (memberError) setMemberError("")
                                            }}
                                            readOnly={memberLoading}
                                            autoComplete="off"
                                            autoFocus
                                            placeholder="ยิงบาร์โค้ดสมาชิกที่นี่..."
                                            className="flex-1 h-11 px-4 rounded-xl bg-white border border-black/15 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 font-mono text-sm text-[#1d1d1f] placeholder:font-[k-light] placeholder:text-[#86868b] outline-none transition-all"
                                        />
                                        <button
                                            type="submit"
                                            disabled={memberLoading || !memberBarcodeInput.trim()}
                                            className="h-11 px-4 rounded-xl bg-[#1d1d1f] hover:bg-black/85 disabled:opacity-40 text-white text-xs font-[k-medium] inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                                        >
                                            {memberLoading ? (
                                                <Loader2 className="size-4 animate-spin" />
                                            ) : (
                                                <span>ตรวจสอบ</span>
                                            )}
                                        </button>
                                    </div>
                                </div>

                                {memberError && (
                                    <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 flex items-start gap-2.5 text-xs text-red-700">
                                        <AlertCircle className="size-4 shrink-0 mt-0.5" />
                                        <span className="font-[k-regular]">{memberError}</span>
                                    </div>
                                )}
                            </form>
                        ) : (
                            /* STEP 2: Member Found -> Continuous Scan Book Barcodes */
                            <div className="space-y-4">
                                {/* Active Member Card */}
                                <div className="rounded-2xl bg-[#f5f5f7] border border-black/[0.06] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <div className="flex items-start gap-3 min-w-0">
                                        <div className="size-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                                            <UserCheck className="size-5" />
                                        </div>
                                        <div className="min-w-0">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="font-[k-medium] text-sm text-[#1d1d1f] truncate">
                                                    {borrowMember.fullName}
                                                </span>
                                                <span className="px-2 py-0.5 rounded-full bg-white text-[11px] font-mono text-[#1d1d1f] border border-black/[0.06]">
                                                    mbrid: {borrowMember.mbrid}
                                                </span>
                                                <span className="px-2 py-0.5 rounded-full bg-blue-50 text-[11px] font-[k-medium] text-blue-700">
                                                    {borrowMember.classificationName}
                                                </span>
                                            </div>
                                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#86868b] mt-1 font-[k-regular]">
                                                <span className="font-mono">
                                                    Barcode: {borrowMember.barcode_nmbr}
                                                </span>
                                                <span>•</span>
                                                <span>
                                                    กำลังยืมรวม{" "}
                                                    <strong className="text-[#1d1d1f] font-[k-medium]">
                                                        {borrowMember.activeBorrowCount}
                                                    </strong>{" "}
                                                    เล่ม
                                                </span>
                                                <span>•</span>
                                                <span>
                                                    {limitedPrivileges.length > 0
                                                        ? `จำกัดสิทธิ์: ${limitedPrivileges
                                                              .map((p) => `${p.materialName} ${p.checkout_limit} เล่ม`)
                                                              .join(", ")}`
                                                        : "สิทธิ์การยืม: ไม่จำกัดจำนวน"}
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={handleSwitchMember}
                                        className="h-8 px-3 rounded-full bg-white hover:bg-black/[0.04] border border-black/10 text-xs font-[k-medium] text-[#1d1d1f] inline-flex items-center gap-1.5 self-start sm:self-center shrink-0 cursor-pointer transition-colors"
                                    >
                                        <RotateCcw className="size-3.5" />
                                        <span>เปลี่ยนผู้ยืม</span>
                                    </button>
                                </div>

                                {/* Book Barcode Scanner Input */}
                                <form onSubmit={handleBookScanSubmit} className="space-y-3">
                                    <div className="rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-50/40 p-4 space-y-2.5">
                                        <div className="flex items-center justify-between text-xs">
                                            <label
                                                htmlFor="book-barcode-scanner"
                                                className="font-[k-medium] text-[#1d1d1f] inline-flex items-center gap-1.5"
                                            >
                                                <Barcode className="size-4 text-emerald-600" />
                                                ยิงบาร์โค้ดตัวเล่มหนังสือ (biblio_copy.barcode_nmbr)
                                            </label>
                                            <span className="inline-flex items-center gap-1 text-[11px] font-[k-regular] text-emerald-700">
                                                <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                                ยิงต่อเนื่องได้ทันที
                                            </span>
                                        </div>

                                        <div className="flex gap-2">
                                            <input
                                                ref={bookInputRef}
                                                id="book-barcode-scanner"
                                                type="text"
                                                value={bookBarcodeInput}
                                                onChange={(e) => {
                                                    setBookBarcodeInput(e.target.value)
                                                    if (borrowError) setBorrowError("")
                                                }}
                                                readOnly={borrowLoading}
                                                autoComplete="off"
                                                autoFocus
                                                placeholder="ยิงบาร์โค้ดหนังสือเพื่อทำรายการยืม..."
                                                className="flex-1 h-11 px-4 rounded-xl bg-white border border-black/15 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 font-mono text-sm text-[#1d1d1f] placeholder:font-[k-light] placeholder:text-[#86868b] outline-none transition-all"
                                            />
                                            <button
                                                type="submit"
                                                disabled={borrowLoading || !bookBarcodeInput.trim()}
                                                className="h-11 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-[k-medium] inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                                            >
                                                {borrowLoading ? (
                                                    <Loader2 className="size-4 animate-spin" />
                                                ) : (
                                                    <span>ยืมเล่มนี้</span>
                                                )}
                                            </button>
                                        </div>
                                    </div>

                                    {borrowError && (
                                        <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 flex items-start gap-2.5 text-xs text-red-700">
                                            <AlertCircle className="size-4 shrink-0 mt-0.5" />
                                            <span className="font-[k-regular]">{borrowError}</span>
                                        </div>
                                    )}
                                </form>

                                {/* Session Borrowed Books List */}
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between text-xs">
                                        <h4 className="font-[k-medium] text-[#1d1d1f]">
                                            รายการที่ยืมในรอบนี้ ({sessionBorrows.length} เล่ม)
                                        </h4>
                                        {staffUser && (
                                            <span className="font-mono text-[11px] text-[#86868b]">
                                                staff_id: {staffUser.userid}
                                            </span>
                                        )}
                                    </div>

                                    {sessionBorrows.length === 0 ? (
                                        <div className="rounded-2xl border border-black/[0.06] py-6 px-4 text-center text-xs text-[#86868b] font-[k-light]">
                                            ยังไม่มีรายการที่ยิงในรอบนี้ — ใช้เครื่องสแกนยิงบาร์โค้ดหนังสือได้เลย
                                        </div>
                                    ) : (
                                        <div className="max-h-52 overflow-y-auto divide-y divide-black/[0.06] rounded-2xl border border-black/[0.06] bg-white">
                                            {sessionBorrows.map((item, i) => (
                                                <div
                                                    key={`${item.bibid}-${item.copyid}-${i}`}
                                                    className="px-4 py-3 flex items-center justify-between gap-3 text-xs"
                                                >
                                                    <div className="min-w-0 space-y-0.5">
                                                        <p className="font-[k-medium] text-[#1d1d1f] truncate">
                                                            {item.title}
                                                        </p>
                                                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#86868b]">
                                                            <span className="font-mono text-[#1d1d1f] font-medium">
                                                                Barcode: {item.barcode_nmbr}
                                                            </span>
                                                            <span>•</span>
                                                            <span>ฉบับที่ {item.copyid}</span>
                                                            <span>•</span>
                                                            <span className="font-mono text-amber-700">
                                                                status: {item.status_cd}
                                                            </span>
                                                        </div>
                                                    </div>

                                                    <div className="text-right shrink-0">
                                                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-mono text-[11px] font-medium">
                                                            <CalendarClock className="size-3" />
                                                            คืน {item.due_back_dt}
                                                        </span>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                {/* Footer Finish Button */}
                                <div className="pt-2 flex items-center justify-end gap-2 border-t border-black/[0.06]">
                                    <button
                                        type="button"
                                        onClick={handleFinishBorrowModal}
                                        className="h-10 px-5 rounded-full bg-[#1d1d1f] hover:bg-black/85 text-white text-xs font-[k-medium] inline-flex items-center gap-1.5 cursor-pointer transition-all active:scale-95"
                                    >
                                        <CheckCircle2 className="size-4" />
                                        <span>เสร็จสิ้น ({sessionBorrows.length} เล่ม)</span>
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </DialogContent>
            </Dialog>

            {/* Return Modal (Hardware Barcode Scanner Workflow) */}
            <Dialog
                open={isReturnOpen}
                onOpenChange={(open) => {
                    if (!open) {
                        handleCloseReturnModal()
                    } else {
                        setIsReturnOpen(true)
                    }
                }}
            >
                <DialogContent
                    initialFocus={returnInputRef}
                    onKeyDown={handleReturnModalKeyDown}
                    className="sm:max-w-xl max-h-[88vh] overflow-y-auto rounded-3xl bg-white text-[#1d1d1f] border border-black/[0.08] p-0 shadow-2xl"
                >
                    <div className="p-6 sm:p-7 space-y-5">
                        {/* Header */}
                        <div className="pr-6">
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-[11px] font-[k-medium] text-emerald-700 mb-2">
                                <BookCheck className="size-3.5" />
                                <span>ระบบคืนหนังสือด้วยเครื่องสแกนบาร์โค้ด</span>
                            </div>
                            <DialogTitle className="font-[k-medium] text-xl text-[#1d1d1f]">
                                สแกนบาร์โค้ดหนังสือเพื่อคืน
                            </DialogTitle>
                            <p className="font-[k-light] text-xs text-[#86868b] mt-0.5">
                                ยิงบาร์โค้ดหนังสือได้ต่อเนื่องหลายเล่ม ตรวจสอบรายการด้านล่างแล้วกดเสร็จสิ้นเพื่อนำหนังสือขึ้นชั้นทันที
                            </p>
                        </div>

                        {/* Scanner Input */}
                        <form onSubmit={handleReturnScanSubmit} className="space-y-3">
                            <div className="rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-50/40 p-4 space-y-2.5">
                                <div className="flex items-center justify-between text-xs">
                                    <label
                                        htmlFor="return-barcode-scanner"
                                        className="font-[k-medium] text-[#1d1d1f] inline-flex items-center gap-1.5"
                                    >
                                        <Barcode className="size-4 text-emerald-600" />
                                        บาร์โค้ดตัวเล่มหนังสือ (biblio_copy.barcode_nmbr)
                                    </label>
                                    <span className="inline-flex items-center gap-1 text-[11px] font-[k-regular] text-emerald-700">
                                        <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                        พร้อมรับสัญญาณเครื่องสแกน
                                    </span>
                                </div>

                                <div className="flex gap-2">
                                    <input
                                        ref={returnInputRef}
                                        id="return-barcode-scanner"
                                        type="text"
                                        value={returnBarcodeInput}
                                        onChange={(e) => {
                                            setReturnBarcodeInput(e.target.value)
                                            if (returnError) setReturnError("")
                                        }}
                                        readOnly={returnLookupLoading || returnSubmitLoading}
                                        autoComplete="off"
                                        autoFocus
                                        placeholder="ยิงบาร์โค้ดหนังสือที่ต้องการคืน..."
                                        className="flex-1 h-11 px-4 rounded-xl bg-white border border-black/15 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 font-mono text-sm text-[#1d1d1f] placeholder:font-[k-light] placeholder:text-[#86868b] outline-none transition-all"
                                    />
                                    <button
                                        type="submit"
                                        disabled={returnLookupLoading || returnSubmitLoading || !returnBarcodeInput.trim()}
                                        className="h-11 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-[k-medium] inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                                    >
                                        {returnLookupLoading ? (
                                            <Loader2 className="size-4 animate-spin" />
                                        ) : (
                                            <span>เพิ่มรายการ</span>
                                        )}
                                    </button>
                                </div>
                            </div>

                            {returnError && (
                                <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 flex items-start gap-2.5 text-xs text-red-700">
                                    <AlertCircle className="size-4 shrink-0 mt-0.5" />
                                    <span className="font-[k-regular]">{returnError}</span>
                                </div>
                            )}
                        </form>

                        {/* Pending Return List */}
                        <div className="space-y-2">
                            <div className="flex items-center justify-between text-xs">
                                <h4 className="font-[k-medium] text-[#1d1d1f]">
                                    รายการที่กำลังจะคืน ({pendingReturns.length} เล่ม)
                                </h4>
                                {staffUser && (
                                    <span className="font-mono text-[11px] text-[#86868b]">
                                        staff_id: {staffUser.userid}
                                    </span>
                                )}
                            </div>

                            {pendingReturns.length === 0 ? (
                                <div className="rounded-2xl border border-black/[0.06] py-8 px-4 text-center text-xs text-[#86868b] font-[k-light]">
                                    ยังไม่มีรายการ — ใช้เครื่องสแกนยิงบาร์โค้ดหนังสือที่ต้องการคืนได้เลย
                                </div>
                            ) : (
                                <div className="max-h-60 overflow-y-auto divide-y divide-black/[0.06] rounded-2xl border border-black/[0.06] bg-white">
                                    {pendingReturns.map((item) => (
                                        <div
                                            key={item.barcode_nmbr}
                                            className="px-4 py-3 flex items-center justify-between gap-3 text-xs"
                                        >
                                            <div className="min-w-0 space-y-0.5">
                                                <div className="flex items-center gap-2">
                                                    <p className="font-[k-medium] text-[#1d1d1f] truncate">
                                                        {item.title}
                                                    </p>
                                                    {item.isOverdue && (
                                                        <span className="px-2 py-0.5 rounded-full bg-red-50 text-red-700 text-[10px] font-[k-medium] shrink-0">
                                                            เกินกำหนด
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#86868b]">
                                                    <span className="font-mono text-[#1d1d1f] font-medium">
                                                        Barcode: {item.barcode_nmbr}
                                                    </span>
                                                    <span>•</span>
                                                    <span>ฉบับที่ {item.copyid}</span>
                                                    <span>•</span>
                                                    <span>
                                                        ผู้ยืม: <strong className="text-[#1d1d1f] font-[k-medium]">{item.borrowerName}</strong>
                                                        {item.mbrid ? ` (mbrid: ${item.mbrid})` : ""}
                                                    </span>
                                                    {item.due_back_dt && (
                                                        <>
                                                            <span>•</span>
                                                            <span className="font-mono">กำหนดคืน {item.due_back_dt}</span>
                                                        </>
                                                    )}
                                                </div>
                                            </div>

                                            <button
                                                type="button"
                                                onClick={() => handleRemovePendingReturn(item.barcode_nmbr)}
                                                disabled={returnSubmitLoading}
                                                title="นำออกจากรายการคืน"
                                                className="size-8 rounded-full hover:bg-red-50 text-[#86868b] hover:text-red-600 inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                                            >
                                                <Trash2 className="size-4" />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Footer Commit Button */}
                        <div className="pt-2 flex items-center justify-end gap-2 border-t border-black/[0.06]">
                            <button
                                type="button"
                                onClick={handleCloseReturnModal}
                                disabled={returnSubmitLoading}
                                className="h-10 px-4 rounded-full bg-black/[0.05] hover:bg-black/[0.09] text-[#1d1d1f] text-xs font-[k-medium] cursor-pointer transition-colors"
                            >
                                ยกเลิก
                            </button>
                            <button
                                type="button"
                                onClick={handleCommitReturn}
                                disabled={pendingReturns.length === 0 || returnSubmitLoading}
                                className="h-10 px-5 rounded-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-[k-medium] inline-flex items-center gap-1.5 cursor-pointer transition-all active:scale-95"
                            >
                                {returnSubmitLoading ? (
                                    <Loader2 className="size-4 animate-spin" />
                                ) : (
                                    <CheckCircle2 className="size-4" />
                                )}
                                <span>เสร็จสิ้น (คืนขึ้นชั้น {pendingReturns.length} เล่ม)</span>
                            </button>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>

            {/* Backdrop for Flying Open Book Guide */}
            <AnimatePresence>
                {isGuideOpen && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.25 }}
                        onClick={() => setIsGuideOpen(false)}
                        className="fixed inset-0 z-40 bg-black/45 backdrop-blur-md"
                    />
                )}
            </AnimatePresence>

            {/* 3D Wand Model at Bottom-Right Corner */}
            <div className="fixed bottom-4 right-32 sm:right-40 z-20 pointer-events-auto">
                <WandModel3D className="w-20 h-24 sm:w-24 sm:h-28 cursor-grab active:cursor-grabbing" />
            </div>

            {/* 3D Book Model: Flies from Bottom-Right to Center & Enlarges like Opening a Book */}
            <motion.div
                initial={false}
                animate={
                    isGuideOpen
                        ? {
                              right: "50%",
                              bottom: "50%",
                              x: "50%",
                              y: "50%",
                              width: "min(92vw, 780px)",
                              height: "min(82vh, 520px)",
                          }
                        : {
                              right: "1rem",
                              bottom: "1rem",
                              x: "0%",
                              y: "0%",
                              width: "8.5rem",
                              height: "8.5rem",
                          }
                }
                transition={{
                    type: "spring",
                    stiffness: 210,
                    damping: 24,
                    mass: 0.9,
                }}
                onPointerDown={(e) => {
                    if (isGuideOpen) return
                    bookPointerDownRef.current = { x: e.clientX, y: e.clientY }
                }}
                onPointerUp={(e) => {
                    if (isGuideOpen) return
                    const start = bookPointerDownRef.current
                    bookPointerDownRef.current = null
                    if (!start) return
                    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) < 6) {
                        setIsGuideOpen(true)
                    }
                }}
                title={isGuideOpen ? "" : "คลิกเพื่อเปิดหนังสือคู่มือการใช้งาน"}
                style={{ perspective: 1200 }}
                className={cn(
                    "fixed pointer-events-auto",
                    isGuideOpen ? "z-50" : "z-20 cursor-pointer"
                )}
            >
                {/* Enlarged 3D Book Canvas (always mounted for seamless flight) */}
                <div
                    className={cn(
                        "w-full h-full transition-opacity duration-300",
                        isGuideOpen ? "pointer-events-none opacity-35 scale-105" : "opacity-100"
                    )}
                >
                    <BookModel3D isOpen={isGuideOpen} className="w-full h-full" />
                </div>

                {/* Open Book 2-Page Reading Spread */}
                <AnimatePresence>
                    {isGuideOpen && (
                        <motion.div
                            initial={{ opacity: 0, scale: 0.72, rotateX: 14 }}
                            animate={{ opacity: 1, scale: 1, rotateX: 0 }}
                            exit={{ opacity: 0, scale: 0.78, rotateX: 10 }}
                            transition={{
                                delay: 0.16,
                                type: "spring",
                                stiffness: 260,
                                damping: 24,
                            }}
                            onClick={(e) => e.stopPropagation()}
                            className="absolute inset-0 rounded-[26px] bg-[#fcfaf5] text-[#1d1d1f] border border-amber-900/15 shadow-[0_30px_90px_rgba(0,0,0,0.35)] overflow-hidden flex flex-col sm:flex-row"
                        >
                            {/* Close Button */}
                            <button
                                type="button"
                                onClick={() => setIsGuideOpen(false)}
                                aria-label="ปิดหนังสือคู่มือ"
                                className="absolute top-3.5 right-3.5 z-20 size-8 rounded-full bg-black/[0.06] hover:bg-black/[0.12] text-[#515154] hover:text-[#1d1d1f] flex items-center justify-center transition-colors cursor-pointer"
                            >
                                <X className="size-4" />
                            </button>

                            {/* Left Page: Book Cover / Intro */}
                            <div className="w-full sm:w-[40%] bg-gradient-to-br from-[#f6f1e6] to-[#efe7d6] border-b sm:border-b-0 sm:border-r border-amber-900/10 p-6 sm:p-7 flex flex-col justify-between relative">
                                <div className="space-y-3">
                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-900/10 text-amber-900 text-[11px] font-[k-medium]">
                                        <BookOpen className="size-3.5" />
                                        <span>คู่มือห้องสมุด</span>
                                    </span>
                                    <h2 className="font-[k-medium] text-xl sm:text-2xl leading-snug text-[#1d1d1f]">
                                        คู่มือการใช้งานห้องสมุด
                                    </h2>
                                    <p className="font-[k-light] text-xs text-[#515154] leading-relaxed">
                                        แนะนำขั้นตอนการใช้งานระบบสืบค้นและยืม-คืนหนังสือ โรงเรียนวัดห้วยแก้ว
                                    </p>
                                </div>

                                <div className="hidden sm:flex items-center gap-2 text-[11px] font-[k-regular] text-[#86868b] pt-4 border-t border-amber-900/10">
                                    <span>กดปุ่ม ESC หรือคลิกพื้นหลังเพื่อปิดหนังสือ</span>
                                </div>
                            </div>

                            {/* Center Book Spine Shadow (Desktop) */}
                            <div className="hidden sm:block absolute top-0 bottom-0 left-[40%] w-6 -translate-x-1/2 pointer-events-none bg-gradient-to-r from-transparent via-black/[0.08] to-transparent" />

                            {/* Right Page: Guide Content */}
                            <div className="flex-1 overflow-y-auto p-5 sm:p-7 sm:pr-10 space-y-3.5">
                                <div className="rounded-2xl bg-white/85 border border-black/[0.06] p-4 space-y-1.5 shadow-2xs">
                                    <div className="flex items-center gap-2 font-[k-medium] text-sm text-[#1d1d1f]">
                                        <Search className="size-4 text-blue-600 shrink-0" />
                                        <span>1. การค้นหาและเลือกดูหนังสือ</span>
                                    </div>
                                    <p className="font-[k-light] text-xs text-[#515154] leading-relaxed">
                                        กดที่ช่องค้นหาด้านบน (หรือกด ⌘K / Ctrl+K) เพื่อค้นหาชื่อเรื่อง ชื่อผู้แต่ง หรือเลข ISBN พร้อมดูคำแนะนำแบบทันที หรือเลื่อนดูจากแถบ &ldquo;หนังสือเข้าใหม่&rdquo; และ &ldquo;หนังสือยอดนิยม&rdquo;
                                    </p>
                                </div>

                                <div className="rounded-2xl bg-white/85 border border-black/[0.06] p-4 space-y-1.5 shadow-2xs">
                                    <div className="flex items-center gap-2 font-[k-medium] text-sm text-[#1d1d1f]">
                                        <BookOpen className="size-4 text-indigo-600 shrink-0" />
                                        <span>2. ตรวจสอบสถานะและตำแหน่งจัดเก็บ</span>
                                    </div>
                                    <p className="font-[k-light] text-xs text-[#515154] leading-relaxed">
                                        คลิกที่การ์ดหนังสือเล่มที่ต้องการเพื่อดูเลขเรียกหนังสือ สถานที่จัดเก็บ และสถานะของตัวเล่มแต่ละฉบับว่าพร้อมให้ยืมบนชั้นหรือถูกยืมอยู่
                                    </p>
                                </div>

                                <div className="rounded-2xl bg-white/85 border border-black/[0.06] p-4 space-y-1.5 shadow-2xs">
                                    <div className="flex items-center gap-2 font-[k-medium] text-sm text-[#1d1d1f]">
                                        <Barcode className="size-4 text-emerald-600 shrink-0" />
                                        <span>3. การยืม-คืนหนังสือ (สำหรับเจ้าหน้าที่)</span>
                                    </div>
                                    <p className="font-[k-light] text-xs text-[#515154] leading-relaxed">
                                        เข้าสู่ระบบด้วยบัญชีเจ้าหน้าที่ที่มุมขวาของแถบด้านบน จากนั้นกดปุ่ม &ldquo;ยืมหนังสือ&rdquo; (สแกนบาร์โค้ดสมาชิกตามด้วยบาร์โค้ดหนังสือ) หรือกดปุ่ม &ldquo;คืนหนังสือ&rdquo; เพื่อสแกนรับหนังสือคืนขึ้นชั้น
                                    </p>
                                </div>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </motion.div>
        </div>
    )
}
