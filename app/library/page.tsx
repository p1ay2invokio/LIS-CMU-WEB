'use client'

import React, { useEffect, useState, useCallback, useRef } from "react"
import { useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { jwtDecode } from "jwt-decode"
import { toast } from "sonner"
import { Toaster } from "@/components/ui/sonner"
import { PlayBook } from "@/class/playbook.class"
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
} from "lucide-react"
import { cn } from "@/lib/utils"

interface StaffTokenPayload {
    userid: number
    username: string
    first_name?: string
    last_name?: string
    role?: number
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

export default function LibraryPage() {
    const router = useRouter()

    const [books, setBooks] = useState<BookItem[]>([])
    const [loading, setLoading] = useState<boolean>(true)
    const [searchQuery, setSearchQuery] = useState<string>("")
    const [debouncedSearch, setDebouncedSearch] = useState<string>("")
    const [currentPage, setCurrentPage] = useState<number>(1)
    const [totalBooks, setTotalBooks] = useState<number>(0)
    const [totalPages, setTotalPages] = useState<number>(1)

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

    const fetchBooks = useCallback(async () => {
        try {
            setLoading(true)
            const playbook = new PlayBook()
            const res = await playbook.getBooks({
                page: currentPage,
                limit: ITEMS_PER_PAGE,
                status: "เสร็จสิ้น",
                opac: "Y",
                search: debouncedSearch || undefined,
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

    const formatCallNumber = (b?: { call_nmbr1?: string | null; call_nmbr2?: string | null; call_nmbr3?: string | null } | null) => {
        if (!b) return "-"
        return [b.call_nmbr1, b.call_nmbr2, b.call_nmbr3].filter(Boolean).join(" ") || "-"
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

                    {/* Search inside Dynamic Island */}
                    <div className="relative flex items-center">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-[#86868b] pointer-events-none" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="ค้นหา..."
                            className="h-8 w-28 sm:w-44 focus:w-36 sm:focus:w-60 pl-8 pr-7 rounded-full bg-black/[0.05] hover:bg-black/[0.08] focus:bg-white/90 text-xs font-[k-regular] text-[#1d1d1f] placeholder:text-[#86868b] outline-none ring-1 ring-transparent focus:ring-black/10 transition-all duration-300"
                        />
                        {searchQuery && (
                            <button
                                type="button"
                                onClick={() => setSearchQuery("")}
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

            {/* Main Content */}
            <main className="max-w-6xl mx-auto px-6 sm:px-12 lg:px-16 py-6 sm:py-8">
                {/* Concise Title Bar */}
                <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.35, ease: "easeOut" }}
                    className="flex items-baseline justify-between mb-5"
                >
                    <h2 className="font-[k-medium] text-xl sm:text-2xl tracking-tight text-[#1d1d1f]">
                        ชั้นหนังสือ
                    </h2>
                    <span className="font-[k-regular] text-xs sm:text-sm text-[#86868b]">
                        {totalBooks.toLocaleString()} รายการ
                    </span>
                </motion.div>

                {/* Book Grid: 4 Columns */}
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
                            {debouncedSearch ? "ลองเปลี่ยนคำค้นหาใหม่อีกครั้ง" : "ยังไม่มีหนังสือที่เผยแพร่ในขณะนี้"}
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
                                    {/* Cover Image */}
                                    <div className="relative aspect-[4/5] w-full overflow-hidden rounded-xl bg-[#f2f2f7] mb-2.5">
                                        <img
                                            src="/cover.png"
                                            alt={book.title || "ปกหนังสือ"}
                                            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500 ease-out"
                                        />
                                        {callNo !== "-" && (
                                            <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-white/90 backdrop-blur-md text-[10px] font-mono font-medium text-[#1d1d1f] shadow-xs">
                                                {callNo}
                                            </span>
                                        )}
                                    </div>

                                    {/* Concise Info */}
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
                                        src="/cover.png"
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
                                            <span
                                                className={cn(
                                                    "size-1.5 rounded-full",
                                                    detailAvailableCount > 0 ? "bg-emerald-500" : "bg-amber-500"
                                                )}
                                            />
                                            {detailAvailableCount > 0
                                                ? `พร้อมให้ยืม ${detailAvailableCount} จาก ${detailCopies.length} เล่ม`
                                                : "ถูกยืมครบทุกเล่ม"}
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
        </div>
    )
}
