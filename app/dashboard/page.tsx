'use client'

import React, { useCallback, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { jwtDecode } from "jwt-decode"
import { toast } from "sonner"
import { Toaster } from "@/components/ui/sonner"
import { PlayBook, resolveBookCoverUrl } from "@/class/playbook.class"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from "@/components/ui/dialog"
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from "@/components/ui/tooltip"
import {
    ArrowLeft,
    BookOpen,
    BookCheck,
    BookMarked,
    Users,
    UserPlus,
    ShieldCheck,
    ShieldPlus,
    AlertCircle,
    Clock,
    RefreshCw,
    LogOut,
    FolderTree,
    Layers,
    Library,
    CalendarClock,
    CheckCircle2,
    Loader2,
    Barcode,
    Search,
    X,
    ExternalLink,
} from "lucide-react"
import { cn } from "@/lib/utils"

interface StaffTokenPayload {
    userid: number
    username: string
    first_name?: string
    last_name?: string
    role?: number | string
    exp?: number
}

interface BreakdownItem {
    code: number
    name: string
    count: number
}

interface ClassificationOption {
    code: number
    description: string
    default_flg?: string
}

interface ActiveBorrowItem {
    bibid: number
    copyid: number
    barcode_nmbr: string
    title: string
    mbrid: number | null
    borrowerName: string
    borrowerBarcode: string | null
    status_begin_dt: string
    due_back_dt: string | null
    isOverdue: boolean
}

interface DashboardOverviewData {
    members: {
        total: number
        active: number
        inactive: number
        byClassification: BreakdownItem[]
        classifications?: ClassificationOption[]
    }
    books: {
        totalTitles: number
        publishedTitles: number
        completedTitles: number
        pendingTitles: number
        totalCopies: number
        availableCopies: number
        borrowedCopies: number
        overdueCopies: number
        otherCopies: number
        byCollection: BreakdownItem[]
        byMaterial: BreakdownItem[]
    }
    staff: {
        total: number
        admins: number
    }
    activeBorrows: ActiveBorrowItem[]
    generatedAt: string
}

interface DashboardMemberItem {
    mbrid: number
    barcode_nmbr: string
    first_name: string
    last_name: string
    fullName: string
    classification: number
    classificationName: string
    home_phone: string | null
    email: string | null
    address: string | null
    is_active: string
    activeBorrowCount: number
    create_dt: string
}

interface DashboardBookItem {
    bibid: number
    title: string
    author: string
    callNumber: string
    material: string
    collection: string
    status: string
    opac_flg: string
    has_cover: string
    cover_path: string
    copyCount: number
    availableCount: number
    borrowedCount: number
    barcodes: string[]
    create_dt: string
}

const DEFAULT_CLASSIFICATIONS: ClassificationOption[] = [
    { code: 1, description: "ผู้ใหญ่", default_flg: "Y" },
    { code: 2, description: "เด็ก", default_flg: "N" },
]

export default function DashboardPage() {
    const router = useRouter()

    const [staffUser, setStaffUser] = useState<StaffTokenPayload | null>(null)
    const [authChecked, setAuthChecked] = useState<boolean>(false)
    const [overview, setOverview] = useState<DashboardOverviewData | null>(null)
    const [loading, setLoading] = useState<boolean>(true)
    const [refreshing, setRefreshing] = useState<boolean>(false)
    const [error, setError] = useState<string>("")

    // Add Member Modal State
    const [isMemberModalOpen, setIsMemberModalOpen] = useState<boolean>(false)
    const [memberSubmitting, setMemberSubmitting] = useState<boolean>(false)
    const [memberFormError, setMemberFormError] = useState<string>("")
    const [memberForm, setMemberForm] = useState({
        barcode_nmbr: "",
        first_name: "",
        last_name: "",
        classification: 1,
        home_phone: "",
        email: "",
        address: "",
    })

    // Add Staff Modal State
    const [isStaffModalOpen, setIsStaffModalOpen] = useState<boolean>(false)
    const [staffSubmitting, setStaffSubmitting] = useState<boolean>(false)
    const [staffFormError, setStaffFormError] = useState<string>("")
    const [staffForm, setStaffForm] = useState({
        username: "",
        last_name: "",
        first_name: "",
        role: 0,
        pwd: "",
    })

    // All Members List Modal State
    const [isMembersListOpen, setIsMembersListOpen] = useState<boolean>(false)
    const [membersListLoading, setMembersListLoading] = useState<boolean>(false)
    const [membersList, setMembersList] = useState<DashboardMemberItem[]>([])
    const [membersSearch, setMembersSearch] = useState<string>("")

    // All Books List Modal State
    const [isBooksListOpen, setIsBooksListOpen] = useState<boolean>(false)
    const [booksListLoading, setBooksListLoading] = useState<boolean>(false)
    const [booksList, setBooksList] = useState<DashboardBookItem[]>([])
    const [booksSearch, setBooksSearch] = useState<string>("")

    useEffect(() => {
        if (typeof window === "undefined") return
        const token = localStorage.getItem("token")
        if (!token) {
            router.replace("/login?redirect=/dashboard")
            return
        }

        try {
            const decoded = jwtDecode<StaffTokenPayload>(token)
            if (decoded?.exp && decoded.exp * 1000 < Date.now()) {
                localStorage.removeItem("token")
                router.replace("/login?redirect=/dashboard")
                return
            }

            if (!decoded?.userid || Number(decoded.role) !== 1) {
                toast.error("เฉพาะผู้ดูแลระบบ (Role 1) เท่านั้นที่สามารถเข้าถึงหน้า Dashboard ได้")
                router.replace("/library")
                return
            }

            setStaffUser(decoded)
            setAuthChecked(true)
        } catch {
            localStorage.removeItem("token")
            router.replace("/login?redirect=/dashboard")
        }
    }, [router])

    const fetchOverview = useCallback(async (isManualRefresh = false, silent = false) => {
        try {
            if (isManualRefresh) {
                setRefreshing(true)
            } else if (!silent) {
                setLoading(true)
            }
            setError("")

            const playbook = new PlayBook()
            const res = await playbook.getDashboardOverview()
            if (res?.success && res?.data) {
                setOverview(res.data)
                if (isManualRefresh && !silent) {
                    toast.success("อัปเดตข้อมูลล่าสุดเรียบร้อยแล้ว")
                }
            } else {
                setError(res?.message || "ไม่สามารถโหลดข้อมูลสรุปได้")
            }
        } catch (err: any) {
            const status = err?.response?.status
            const msg = err?.response?.data?.message || "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อดึงข้อมูล Dashboard ได้"
            setError(msg)
            if (status === 401) {
                router.replace("/login?redirect=/dashboard")
            } else if (status === 403) {
                toast.error("สิทธิ์ไม่เพียงพอสำหรับเข้าถึงหน้า Dashboard")
                router.replace("/library")
            }
        } finally {
            setLoading(false)
            setRefreshing(false)
        }
    }, [router])

    useEffect(() => {
        if (authChecked) {
            fetchOverview(false)
        }
    }, [authChecked, fetchOverview])

    const classificationOptions =
        overview?.members?.classifications && overview.members.classifications.length > 0
            ? overview.members.classifications
            : DEFAULT_CLASSIFICATIONS

    const getDefaultClassification = () => {
        const def = classificationOptions.find((c) => c.default_flg === "Y") || classificationOptions[0]
        return def ? def.code : 1
    }

    const handleOpenMemberModal = () => {
        setMemberFormError("")
        setMemberForm({
            barcode_nmbr: "",
            first_name: "",
            last_name: "",
            classification: getDefaultClassification(),
            home_phone: "",
            email: "",
            address: "",
        })
        setIsMemberModalOpen(true)
    }

    const handleOpenStaffModal = () => {
        setStaffFormError("")
        setStaffForm({
            username: "",
            last_name: "",
            first_name: "",
            role: 0,
            pwd: "",
        })
        setIsStaffModalOpen(true)
    }

    const handleOpenMembersListModal = async () => {
        setMembersSearch("")
        setIsMembersListOpen(true)
        setMembersListLoading(true)
        try {
            const playbook = new PlayBook()
            const res = await playbook.getDashboardMembers()
            if (res?.success && Array.isArray(res.data)) {
                setMembersList(res.data)
            } else {
                setMembersList([])
                toast.error(res?.message || "ไม่สามารถโหลดรายชื่อสมาชิกได้")
            }
        } catch (err: any) {
            setMembersList([])
            toast.error(err?.response?.data?.message || "ไม่สามารถโหลดรายชื่อสมาชิกได้")
        } finally {
            setMembersListLoading(false)
        }
    }

    const handleOpenBooksListModal = async () => {
        setBooksSearch("")
        setIsBooksListOpen(true)
        setBooksListLoading(true)
        try {
            const playbook = new PlayBook()
            const res = await playbook.getDashboardBooks()
            if (res?.success && Array.isArray(res.data)) {
                setBooksList(res.data)
            } else {
                setBooksList([])
                toast.error(res?.message || "ไม่สามารถโหลดรายการหนังสือได้")
            }
        } catch (err: any) {
            setBooksList([])
            toast.error(err?.response?.data?.message || "ไม่สามารถโหลดรายการหนังสือได้")
        } finally {
            setBooksListLoading(false)
        }
    }

    const handleCreateMemberSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        if (memberSubmitting) return

        const barcode_nmbr = memberForm.barcode_nmbr.trim()
        const first_name = memberForm.first_name.trim()
        const last_name = memberForm.last_name.trim()

        if (!barcode_nmbr) {
            setMemberFormError("กรุณากรอกรหัสบาร์โค้ด / รหัสประจำตัวสมาชิก")
            return
        }
        if (!first_name) {
            setMemberFormError("กรุณากรอกชื่อสมาชิก")
            return
        }

        setMemberSubmitting(true)
        setMemberFormError("")
        try {
            const playbook = new PlayBook()
            const res = await playbook.createMember({
                barcode_nmbr,
                first_name,
                last_name,
                classification: Number(memberForm.classification) || 1,
                home_phone: memberForm.home_phone.trim() || undefined,
                email: memberForm.email.trim() || undefined,
                address: memberForm.address.trim() || undefined,
            })

            if (res?.success) {
                toast.success(res.message || "เพิ่มข้อมูลสมาชิกสำเร็จ")
                setIsMemberModalOpen(false)
                fetchOverview(true, true)
            } else {
                const msg = res?.message || "ไม่สามารถบันทึกข้อมูลสมาชิกได้"
                setMemberFormError(msg)
                toast.error(msg)
            }
        } catch (err: any) {
            const msg = err?.response?.data?.message || "เกิดข้อผิดพลาดในการบันทึกข้อมูลสมาชิก"
            setMemberFormError(msg)
            toast.error(msg)
        } finally {
            setMemberSubmitting(false)
        }
    }

    const handleCreateStaffSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        if (staffSubmitting) return

        const username = staffForm.username.trim()
        const last_name = staffForm.last_name.trim()
        const first_name = staffForm.first_name.trim()

        if (!username) {
            setStaffFormError("กรุณากรอก Username / รหัสนักศึกษา")
            return
        }
        if (!last_name) {
            setStaffFormError("กรุณากรอกชื่อสำหรับแสดงในระบบ")
            return
        }

        setStaffSubmitting(true)
        setStaffFormError("")
        try {
            const playbook = new PlayBook()
            const res = await playbook.createStaff({
                username,
                last_name,
                first_name: first_name || undefined,
                role: Number(staffForm.role) === 1 ? 1 : 0,
                pwd: staffForm.pwd.trim() || undefined,
            })

            if (res?.success) {
                toast.success(res.message || "เพิ่มเจ้าหน้าที่สำเร็จ")
                setIsStaffModalOpen(false)
                fetchOverview(true, true)
            } else {
                const msg = res?.message || "ไม่สามารถบันทึกข้อมูลเจ้าหน้าที่ได้"
                setStaffFormError(msg)
                toast.error(msg)
            }
        } catch (err: any) {
            const msg = err?.response?.data?.message || "เกิดข้อผิดพลาดในการบันทึกข้อมูลเจ้าหน้าที่"
            setStaffFormError(msg)
            toast.error(msg)
        } finally {
            setStaffSubmitting(false)
        }
    }

    const handleLogout = () => {
        if (typeof window !== "undefined") {
            localStorage.removeItem("token")
        }
        toast.success("ออกจากระบบเรียบร้อยแล้ว")
        router.replace("/library")
    }

    if (!authChecked) {
        return (
            <div className="min-h-screen bg-[#f5f5f7] flex items-center justify-center">
                <div className="flex items-center gap-2.5 text-sm font-[k-regular] text-[#86868b]">
                    <RefreshCw className="size-4 animate-spin" />
                    <span>กำลังตรวจสอบสิทธิ์ผู้ใช้งาน...</span>
                </div>
            </div>
        )
    }

    const adminDisplayName = staffUser?.last_name || staffUser?.first_name || staffUser?.username || "Admin"
    const totalCopies = overview?.books.totalCopies ?? 0
    const availablePct = totalCopies > 0
        ? Math.round(((overview?.books.availableCopies ?? 0) / totalCopies) * 100)
        : 0

    const formattedUpdatedTime = overview?.generatedAt
        ? new Date(overview.generatedAt).toLocaleTimeString("th-TH", {
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
          })
        : "-"

    return (
        <TooltipProvider delay={150}>
            <div className="min-h-screen bg-[#f5f5f7] text-[#1d1d1f] selection:bg-blue-500/15">
                <Toaster position="top-center" richColors />

                {/* Floating Header */}
                <header className="sticky top-3 z-30 flex justify-center px-4 pointer-events-none">
                    <motion.div
                        initial={{ y: -24, opacity: 0, scale: 0.96 }}
                        animate={{ y: 0, opacity: 1, scale: 1 }}
                        transition={{ type: "spring", stiffness: 320, damping: 26 }}
                        className="pointer-events-auto flex items-center gap-2 sm:gap-2.5 px-2.5 py-2 rounded-full bg-white/75 backdrop-blur-2xl text-[#1d1d1f] shadow-[0_8px_30px_rgba(0,0,0,0.08)] border border-black/[0.08] max-w-full"
                    >
                        <button
                            type="button"
                            onClick={() => router.push("/library")}
                            className="h-8 px-3 rounded-full bg-black/[0.05] hover:bg-black/[0.09] text-xs font-[k-medium] text-[#1d1d1f] inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
                        >
                            <ArrowLeft className="size-3.5" />
                            <span>หน้าห้องสมุด</span>
                        </button>

                        <div className="h-4 w-px bg-black/10 shrink-0" />

                        <div className="flex items-center gap-2 px-1 min-w-0">
                            <span className="font-[k-medium] text-xs sm:text-sm tracking-tight text-[#1d1d1f] truncate">
                                Dashboard • โรงเรียนวัดห้วยแก้ว
                            </span>
                        </div>

                        <div className="h-4 w-px bg-black/10 shrink-0" />

                        <div className="flex items-center gap-1.5 shrink-0">
                            {/* Icon Button: Add Member */}
                            <Tooltip>
                                <TooltipTrigger
                                    render={
                                        <button
                                            type="button"
                                            onClick={handleOpenMemberModal}
                                            aria-label="เพิ่มสมาชิก"
                                            className="size-8 rounded-full bg-blue-500/10 hover:bg-blue-500/20 text-blue-600 inline-flex items-center justify-center cursor-pointer transition-all active:scale-95"
                                        />
                                    }
                                >
                                    <UserPlus className="size-4" />
                                </TooltipTrigger>
                                <TooltipContent className="font-[k-regular] text-xs">
                                    เพิ่มสมาชิก (Member)
                                </TooltipContent>
                            </Tooltip>

                            {/* Icon Button: Add Staff */}
                            <Tooltip>
                                <TooltipTrigger
                                    render={
                                        <button
                                            type="button"
                                            onClick={handleOpenStaffModal}
                                            aria-label="เพิ่มเจ้าหน้าที่"
                                            className="size-8 rounded-full bg-purple-500/10 hover:bg-purple-500/20 text-purple-600 inline-flex items-center justify-center cursor-pointer transition-all active:scale-95"
                                        />
                                    }
                                >
                                    <ShieldPlus className="size-4" />
                                </TooltipTrigger>
                                <TooltipContent className="font-[k-regular] text-xs">
                                    เพิ่มเจ้าหน้าที่ (Staff)
                                </TooltipContent>
                            </Tooltip>

                            <button
                                type="button"
                                onClick={() => router.push("/catalog")}
                                className="hidden sm:inline-flex h-8 px-3.5 rounded-full bg-[#1d1d1f] hover:bg-black/80 text-white text-xs font-[k-medium] items-center gap-1.5 cursor-pointer transition-all active:scale-95"
                            >
                                <Library className="size-3.5" />
                                <span>จัดการทรัพยากร</span>
                            </button>

                            <Tooltip>
                                <TooltipTrigger
                                    render={
                                        <button
                                            type="button"
                                            onClick={() => fetchOverview(true)}
                                            disabled={loading || refreshing}
                                            aria-label="รีเฟรชข้อมูล"
                                            className="size-8 rounded-full bg-black/[0.05] hover:bg-black/[0.09] text-[#1d1d1f] inline-flex items-center justify-center cursor-pointer transition-colors disabled:opacity-50"
                                        />
                                    }
                                >
                                    <RefreshCw className={cn("size-3.5", refreshing && "animate-spin")} />
                                </TooltipTrigger>
                                <TooltipContent className="font-[k-regular] text-xs">
                                    รีเฟรชข้อมูล
                                </TooltipContent>
                            </Tooltip>

                            <Tooltip>
                                <TooltipTrigger
                                    render={
                                        <button
                                            type="button"
                                            onClick={handleLogout}
                                            aria-label="ออกจากระบบ"
                                            className="size-8 rounded-full bg-black/[0.05] hover:bg-red-50 text-[#86868b] hover:text-red-600 inline-flex items-center justify-center cursor-pointer transition-colors"
                                        />
                                    }
                                >
                                    <LogOut className="size-3.5" />
                                </TooltipTrigger>
                                <TooltipContent className="font-[k-regular] text-xs">
                                    ออกจากระบบ ({adminDisplayName})
                                </TooltipContent>
                            </Tooltip>
                        </div>
                    </motion.div>
                </header>

                <main className="max-w-6xl mx-auto px-6 sm:px-12 lg:px-16 py-6 sm:py-8 space-y-6">
                    {/* Page Heading */}
                    <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.35, ease: "easeOut" }}
                        className="flex flex-col sm:flex-row sm:items-end justify-between gap-2"
                    >
                        <div>
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-500/10 text-blue-700 text-[11px] font-[k-medium] mb-2">
                                <ShieldCheck className="size-3.5" />
                                <span>ผู้ดูแลระบบ ({adminDisplayName})</span>
                            </div>
                            <h1 className="font-[k-medium] text-2xl sm:text-3xl tracking-tight text-[#1d1d1f]">
                                ภาพรวมข้อมูลพื้นฐานห้องสมุด
                            </h1>
                        </div>
                        <p className="font-[k-regular] text-xs text-[#86868b]">
                            อัปเดตล่าสุด: {formattedUpdatedTime}
                        </p>
                    </motion.div>

                    {error && (
                        <div className="rounded-2xl bg-red-50 border border-red-200/80 px-4 py-3.5 flex items-center justify-between gap-3 text-red-700">
                            <div className="flex items-center gap-2.5 text-sm font-[k-regular]">
                                <AlertCircle className="size-4 shrink-0" />
                                <span>{error}</span>
                            </div>
                            <button
                                type="button"
                                onClick={() => fetchOverview(true)}
                                className="px-3 py-1 rounded-full bg-white text-xs font-[k-medium] text-red-700 border border-red-200 hover:bg-red-100/50 cursor-pointer shrink-0"
                            >
                                ลองใหม่
                            </button>
                        </div>
                    )}

                    {loading ? (
                        <div className="space-y-6">
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                                {Array.from({ length: 4 }).map((_, idx) => (
                                    <div
                                        key={idx}
                                        className="rounded-2xl bg-white p-5 border border-black/[0.05] shadow-2xs animate-pulse space-y-3"
                                    >
                                        <div className="size-10 rounded-xl bg-black/[0.05]" />
                                        <div className="h-3.5 w-24 bg-black/[0.05] rounded" />
                                        <div className="h-7 w-20 bg-black/[0.07] rounded" />
                                        <div className="h-3 w-32 bg-black/[0.04] rounded" />
                                    </div>
                                ))}
                            </div>
                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                                {Array.from({ length: 3 }).map((_, idx) => (
                                    <div
                                        key={idx}
                                        className="rounded-2xl bg-white p-5 border border-black/[0.05] h-56 animate-pulse"
                                    />
                                ))}
                            </div>
                        </div>
                    ) : overview ? (
                        <>
                            {/* Primary Summary Cards */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                                {/* Total Members + Quick Add Member Icon Button */}
                                <motion.div
                                    initial={{ opacity: 0, y: 12 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ duration: 0.3, delay: 0.02 }}
                                    onClick={handleOpenMembersListModal}
                                    role="button"
                                    tabIndex={0}
                                    onKeyDown={(e) => {
                                        if (e.key === "Enter" || e.key === " ") {
                                            e.preventDefault()
                                            handleOpenMembersListModal()
                                        }
                                    }}
                                    className="rounded-2xl bg-white border border-black/[0.06] hover:border-blue-500/35 hover:shadow-[0_10px_28px_rgba(0,0,0,0.06)] p-5 shadow-[0_2px_10px_rgba(0,0,0,0.03)] flex flex-col justify-between cursor-pointer transition-all group"
                                >
                                    <div className="flex items-center justify-between">
                                        <span className="font-[k-regular] text-xs sm:text-sm text-[#86868b] group-hover:text-blue-600 transition-colors">
                                            สมาชิกทั้งหมด
                                        </span>
                                        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                                            <Tooltip>
                                                <TooltipTrigger
                                                    render={
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation()
                                                                handleOpenMemberModal()
                                                            }}
                                                            aria-label="เพิ่มสมาชิกใหม่"
                                                            className="size-9 rounded-xl bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center shadow-xs cursor-pointer transition-all active:scale-95"
                                                        />
                                                    }
                                                >
                                                    <UserPlus className="size-4" />
                                                </TooltipTrigger>
                                                <TooltipContent className="font-[k-regular] text-xs">
                                                    เพิ่มสมาชิกใหม่
                                                </TooltipContent>
                                            </Tooltip>
                                        </div>
                                    </div>
                                    <div className="mt-3">
                                        <div className="flex items-baseline gap-1.5">
                                            <span className="font-[k-semi-bold] text-3xl tracking-tight text-[#1d1d1f]">
                                                {overview.members.total.toLocaleString()}
                                            </span>
                                            <span className="font-[k-regular] text-xs text-[#86868b]">คน</span>
                                        </div>
                                        <div className="mt-2 pt-2 border-t border-black/[0.05] flex items-center justify-between text-xs font-[k-regular]">
                                            <span className="text-emerald-700">
                                                ใช้งานปกติ {overview.members.active.toLocaleString()} คน
                                            </span>
                                            {overview.members.inactive > 0 ? (
                                                <span className="text-[#86868b]">
                                                    ระงับ {overview.members.inactive.toLocaleString()}
                                                </span>
                                            ) : (
                                                <span className="text-[11px] text-blue-600 opacity-0 group-hover:opacity-100 transition-opacity">
                                                    ดูรายชื่อ →
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </motion.div>

                                {/* Total Books (Copies & Titles) */}
                                <motion.div
                                    initial={{ opacity: 0, y: 12 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ duration: 0.3, delay: 0.06 }}
                                    onClick={handleOpenBooksListModal}
                                    role="button"
                                    tabIndex={0}
                                    onKeyDown={(e) => {
                                        if (e.key === "Enter" || e.key === " ") {
                                            e.preventDefault()
                                            handleOpenBooksListModal()
                                        }
                                    }}
                                    className="rounded-2xl bg-white border border-black/[0.06] hover:border-indigo-500/35 hover:shadow-[0_10px_28px_rgba(0,0,0,0.06)] p-5 shadow-[0_2px_10px_rgba(0,0,0,0.03)] flex flex-col justify-between cursor-pointer transition-all group"
                                >
                                    <div className="flex items-center justify-between">
                                        <span className="font-[k-regular] text-xs sm:text-sm text-[#86868b] group-hover:text-indigo-600 transition-colors">
                                            หนังสือทั้งหมด
                                        </span>
                                        <div className="size-9 rounded-xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center">
                                            <BookOpen className="size-4.5" />
                                        </div>
                                    </div>
                                    <div className="mt-3">
                                        <div className="flex items-baseline gap-1.5">
                                            <span className="font-[k-semi-bold] text-3xl tracking-tight text-[#1d1d1f]">
                                                {overview.books.totalCopies.toLocaleString()}
                                            </span>
                                            <span className="font-[k-regular] text-xs text-[#86868b]">เล่ม</span>
                                        </div>
                                        <div className="mt-2 pt-2 border-t border-black/[0.05] flex items-center justify-between text-xs font-[k-regular] text-[#86868b]">
                                            <span>จาก {overview.books.totalTitles.toLocaleString()} ชื่อเรื่อง</span>
                                            <span>OPAC {overview.books.publishedTitles.toLocaleString()} เรื่อง</span>
                                        </div>
                                    </div>
                                </motion.div>

                                {/* Available on Shelf */}
                                <motion.div
                                    initial={{ opacity: 0, y: 12 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ duration: 0.3, delay: 0.1 }}
                                    className="rounded-2xl bg-white border border-black/[0.06] p-5 shadow-[0_2px_10px_rgba(0,0,0,0.03)] flex flex-col justify-between"
                                >
                                    <div className="flex items-center justify-between">
                                        <span className="font-[k-regular] text-xs sm:text-sm text-[#86868b]">
                                            พร้อมให้ยืมบนชั้น
                                        </span>
                                        <div className="size-9 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
                                            <BookCheck className="size-4.5" />
                                        </div>
                                    </div>
                                    <div className="mt-3">
                                        <div className="flex items-baseline gap-1.5">
                                            <span className="font-[k-semi-bold] text-3xl tracking-tight text-[#1d1d1f]">
                                                {overview.books.availableCopies.toLocaleString()}
                                            </span>
                                            <span className="font-[k-regular] text-xs text-[#86868b]">เล่ม</span>
                                        </div>
                                        <div className="mt-2 pt-2 border-t border-black/[0.05] flex items-center justify-between text-xs font-[k-regular]">
                                            <span className="text-emerald-700">คิดเป็น {availablePct}% ของทั้งหมด</span>
                                            {overview.books.otherCopies > 0 && (
                                                <span className="text-[#86868b]">
                                                    สถานะอื่น {overview.books.otherCopies.toLocaleString()}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </motion.div>

                                {/* Currently Borrowed & Overdue */}
                                <motion.div
                                    initial={{ opacity: 0, y: 12 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ duration: 0.3, delay: 0.14 }}
                                    className="rounded-2xl bg-white border border-black/[0.06] p-5 shadow-[0_2px_10px_rgba(0,0,0,0.03)] flex flex-col justify-between"
                                >
                                    <div className="flex items-center justify-between">
                                        <span className="font-[k-regular] text-xs sm:text-sm text-[#86868b]">
                                            กำลังถูกยืม
                                        </span>
                                        <div className="size-9 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
                                            <BookMarked className="size-4.5" />
                                        </div>
                                    </div>
                                    <div className="mt-3">
                                        <div className="flex items-baseline gap-1.5">
                                            <span className="font-[k-semi-bold] text-3xl tracking-tight text-[#1d1d1f]">
                                                {overview.books.borrowedCopies.toLocaleString()}
                                            </span>
                                            <span className="font-[k-regular] text-xs text-[#86868b]">เล่ม</span>
                                        </div>
                                        <div className="mt-2 pt-2 border-t border-black/[0.05] flex items-center justify-between text-xs font-[k-regular]">
                                            {overview.books.overdueCopies > 0 ? (
                                                <span className="text-red-600 font-[k-medium]">
                                                    เกินกำหนดคืน {overview.books.overdueCopies.toLocaleString()} เล่ม
                                                </span>
                                            ) : (
                                                <span className="text-emerald-700">ไม่มีรายการเกินกำหนดคืน</span>
                                            )}
                                        </div>
                                    </div>
                                </motion.div>
                            </div>

                            {/* Secondary Status Strip (Catalog Status & Staff with Quick Add Staff Icon Button) */}
                            <motion.div
                                initial={{ opacity: 0, y: 12 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.3, delay: 0.18 }}
                                className="grid grid-cols-1 sm:grid-cols-3 gap-4"
                            >
                                <div className="rounded-2xl bg-white border border-black/[0.06] px-5 py-4 flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <div className="size-9 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
                                            <CheckCircle2 className="size-4.5" />
                                        </div>
                                        <div>
                                            <p className="font-[k-regular] text-xs text-[#86868b]">ตรวจสอบเสร็จสิ้น</p>
                                            <p className="font-[k-medium] text-lg text-[#1d1d1f]">
                                                {overview.books.completedTitles.toLocaleString()} เรื่อง
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                <div className="rounded-2xl bg-white border border-black/[0.06] px-5 py-4 flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <div className="size-9 rounded-xl bg-orange-500/10 text-orange-600 flex items-center justify-center">
                                            <Clock className="size-4.5" />
                                        </div>
                                        <div>
                                            <p className="font-[k-regular] text-xs text-[#86868b]">รายการรอตรวจสอบ</p>
                                            <p className="font-[k-medium] text-lg text-[#1d1d1f]">
                                                {overview.books.pendingTitles.toLocaleString()} เรื่อง
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                <div className="rounded-2xl bg-white border border-black/[0.06] px-5 py-4 flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className="size-9 rounded-xl bg-purple-500/10 text-purple-600 flex items-center justify-center shrink-0">
                                            <ShieldCheck className="size-4.5" />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="font-[k-regular] text-xs text-[#86868b]">เจ้าหน้าที่ระบบทั้งหมด</p>
                                            <p className="font-[k-medium] text-lg text-[#1d1d1f] truncate">
                                                {overview.staff.total.toLocaleString()} คน{" "}
                                                <span className="text-xs font-[k-regular] text-[#86868b]">
                                                    (Admin {overview.staff.admins.toLocaleString()})
                                                </span>
                                            </p>
                                        </div>
                                    </div>
                                    <Tooltip>
                                        <TooltipTrigger
                                            render={
                                                <button
                                                    type="button"
                                                    onClick={handleOpenStaffModal}
                                                    aria-label="เพิ่มเจ้าหน้าที่ใหม่"
                                                    className="size-9 rounded-xl bg-purple-600 hover:bg-purple-700 text-white flex items-center justify-center shadow-xs cursor-pointer transition-all active:scale-95 shrink-0"
                                                />
                                            }
                                        >
                                            <ShieldPlus className="size-4" />
                                        </TooltipTrigger>
                                        <TooltipContent className="font-[k-regular] text-xs">
                                            เพิ่มเจ้าหน้าที่ใหม่
                                        </TooltipContent>
                                    </Tooltip>
                                </div>
                            </motion.div>

                            {/* Breakdown Grid: Member Classifications, Collections, Materials */}
                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                                {/* Members by Classification */}
                                <motion.div
                                    initial={{ opacity: 0, y: 12 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ duration: 0.32, delay: 0.2 }}
                                    className="rounded-2xl bg-white border border-black/[0.06] p-5 shadow-[0_2px_10px_rgba(0,0,0,0.03)]"
                                >
                                    <div className="flex items-center justify-between mb-4">
                                        <div className="flex items-center gap-2">
                                            <Users className="size-4 text-blue-600" />
                                            <h2 className="font-[k-medium] text-sm text-[#1d1d1f]">
                                                ประเภทสมาชิก
                                            </h2>
                                        </div>
                                        <span className="font-[k-regular] text-xs text-[#86868b]">
                                            {overview.members.total.toLocaleString()} คน
                                        </span>
                                    </div>

                                    {overview.members.byClassification.length === 0 ? (
                                        <p className="font-[k-light] text-xs text-[#86868b] py-6 text-center">
                                            ยังไม่มีข้อมูลสมาชิกในระบบ
                                        </p>
                                    ) : (
                                        <div className="space-y-3">
                                            {overview.members.byClassification.map((item) => {
                                                const pct = overview.members.total > 0
                                                    ? Math.round((item.count / overview.members.total) * 100)
                                                    : 0
                                                return (
                                                    <div key={item.code} className="space-y-1">
                                                        <div className="flex items-center justify-between text-xs">
                                                            <span className="font-[k-regular] text-[#1d1d1f] truncate pr-2">
                                                                {item.name}
                                                            </span>
                                                            <span className="font-[k-medium] text-[#1d1d1f] shrink-0">
                                                                {item.count.toLocaleString()} คน ({pct}%)
                                                            </span>
                                                        </div>
                                                        <div className="h-1.5 w-full rounded-full bg-black/[0.05] overflow-hidden">
                                                            <div
                                                                className="h-full rounded-full bg-blue-500 transition-all duration-500"
                                                                style={{ width: `${Math.max(pct, item.count > 0 ? 4 : 0)}%` }}
                                                            />
                                                        </div>
                                                    </div>
                                                )
                                            })}
                                        </div>
                                    )}
                                </motion.div>

                                {/* Books by Collection */}
                                <motion.div
                                    initial={{ opacity: 0, y: 12 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ duration: 0.32, delay: 0.24 }}
                                    className="rounded-2xl bg-white border border-black/[0.06] p-5 shadow-[0_2px_10px_rgba(0,0,0,0.03)]"
                                >
                                    <div className="flex items-center justify-between mb-4">
                                        <div className="flex items-center gap-2">
                                            <FolderTree className="size-4 text-indigo-600" />
                                            <h2 className="font-[k-medium] text-sm text-[#1d1d1f]">
                                                หมวดหมู่สถานที่จัดเก็บ
                                            </h2>
                                        </div>
                                        <span className="font-[k-regular] text-xs text-[#86868b]">
                                            {overview.books.totalTitles.toLocaleString()} เรื่อง
                                        </span>
                                    </div>

                                    {overview.books.byCollection.length === 0 ? (
                                        <p className="font-[k-light] text-xs text-[#86868b] py-6 text-center">
                                            ยังไม่มีข้อมูลหมวดหมู่หนังสือ
                                        </p>
                                    ) : (
                                        <div className="space-y-3 max-h-56 overflow-y-auto pr-1">
                                            {overview.books.byCollection.map((item) => {
                                                const pct = overview.books.totalTitles > 0
                                                    ? Math.round((item.count / overview.books.totalTitles) * 100)
                                                    : 0
                                                return (
                                                    <div key={item.code} className="space-y-1">
                                                        <div className="flex items-center justify-between text-xs">
                                                            <span className="font-[k-regular] text-[#1d1d1f] truncate pr-2">
                                                                {item.name}
                                                            </span>
                                                            <span className="font-[k-medium] text-[#1d1d1f] shrink-0">
                                                                {item.count.toLocaleString()} เรื่อง
                                                            </span>
                                                        </div>
                                                        <div className="h-1.5 w-full rounded-full bg-black/[0.05] overflow-hidden">
                                                            <div
                                                                className="h-full rounded-full bg-indigo-500 transition-all duration-500"
                                                                style={{ width: `${Math.max(pct, item.count > 0 ? 4 : 0)}%` }}
                                                            />
                                                        </div>
                                                    </div>
                                                )
                                            })}
                                        </div>
                                    )}
                                </motion.div>

                                {/* Books by Material Type */}
                                <motion.div
                                    initial={{ opacity: 0, y: 12 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ duration: 0.32, delay: 0.28 }}
                                    className="rounded-2xl bg-white border border-black/[0.06] p-5 shadow-[0_2px_10px_rgba(0,0,0,0.03)]"
                                >
                                    <div className="flex items-center justify-between mb-4">
                                        <div className="flex items-center gap-2">
                                            <Layers className="size-4 text-emerald-600" />
                                            <h2 className="font-[k-medium] text-sm text-[#1d1d1f]">
                                                ประเภททรัพยากร
                                            </h2>
                                        </div>
                                        <span className="font-[k-regular] text-xs text-[#86868b]">
                                            {overview.books.byMaterial.length} ประเภท
                                        </span>
                                    </div>

                                    {overview.books.byMaterial.length === 0 ? (
                                        <p className="font-[k-light] text-xs text-[#86868b] py-6 text-center">
                                            ยังไม่มีข้อมูลประเภททรัพยากร
                                        </p>
                                    ) : (
                                        <div className="space-y-3 max-h-56 overflow-y-auto pr-1">
                                            {overview.books.byMaterial.map((item) => {
                                                const pct = overview.books.totalTitles > 0
                                                    ? Math.round((item.count / overview.books.totalTitles) * 100)
                                                    : 0
                                                return (
                                                    <div key={item.code} className="space-y-1">
                                                        <div className="flex items-center justify-between text-xs">
                                                            <span className="font-[k-regular] text-[#1d1d1f] truncate pr-2">
                                                                {item.name}
                                                            </span>
                                                            <span className="font-[k-medium] text-[#1d1d1f] shrink-0">
                                                                {item.count.toLocaleString()} เรื่อง
                                                            </span>
                                                        </div>
                                                        <div className="h-1.5 w-full rounded-full bg-black/[0.05] overflow-hidden">
                                                            <div
                                                                className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                                                                style={{ width: `${Math.max(pct, item.count > 0 ? 4 : 0)}%` }}
                                                            />
                                                        </div>
                                                    </div>
                                                )
                                            })}
                                        </div>
                                    )}
                                </motion.div>
                            </div>

                            {/* Currently Borrowed Books Preview */}
                            <motion.div
                                initial={{ opacity: 0, y: 12 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.34, delay: 0.32 }}
                                className="rounded-2xl bg-white border border-black/[0.06] p-5 shadow-[0_2px_10px_rgba(0,0,0,0.03)]"
                            >
                                <div className="flex items-center justify-between mb-4">
                                    <div className="flex items-center gap-2">
                                        <CalendarClock className="size-4.5 text-amber-600" />
                                        <h2 className="font-[k-medium] text-sm sm:text-base text-[#1d1d1f]">
                                            รายการหนังสือที่กำลังถูกยืมล่าสุด
                                        </h2>
                                    </div>
                                    <span className="font-[k-regular] text-xs text-[#86868b]">
                                        ทั้งหมด {overview.books.borrowedCopies.toLocaleString()} เล่ม
                                    </span>
                                </div>

                                {overview.activeBorrows.length === 0 ? (
                                    <div className="py-8 text-center">
                                        <p className="font-[k-regular] text-sm text-[#86868b]">
                                            ขณะนี้ไม่มีรายการหนังสือที่กำลังถูกยืม
                                        </p>
                                    </div>
                                ) : (
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left border-collapse">
                                            <thead>
                                                <tr className="border-b border-black/[0.06] text-[11px] font-[k-medium] text-[#86868b]">
                                                    <th className="pb-2.5 pr-4">บาร์โค้ด</th>
                                                    <th className="pb-2.5 pr-4">ชื่อหนังสือ</th>
                                                    <th className="pb-2.5 pr-4">ผู้ยืม</th>
                                                    <th className="pb-2.5 pr-4">กำหนดคืน</th>
                                                    <th className="pb-2.5 text-right">สถานะ</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-black/[0.05] text-xs font-[k-regular]">
                                                {overview.activeBorrows.map((item) => (
                                                    <tr key={`${item.bibid}-${item.copyid}`} className="hover:bg-black/[0.015]">
                                                        <td className="py-3 pr-4 font-mono text-[11px] text-[#1d1d1f] whitespace-nowrap">
                                                            {item.barcode_nmbr}
                                                        </td>
                                                        <td className="py-3 pr-4 font-[k-medium] text-[#1d1d1f] max-w-[260px] truncate">
                                                            {item.title}
                                                        </td>
                                                        <td className="py-3 pr-4 text-[#1d1d1f] whitespace-nowrap">
                                                            {item.borrowerName}
                                                            {item.borrowerBarcode && (
                                                                <span className="ml-1.5 font-mono text-[11px] text-[#86868b]">
                                                                    ({item.borrowerBarcode})
                                                                </span>
                                                            )}
                                                        </td>
                                                        <td className="py-3 pr-4 font-mono text-[11px] text-[#86868b] whitespace-nowrap">
                                                            {item.due_back_dt || "-"}
                                                        </td>
                                                        <td className="py-3 text-right whitespace-nowrap">
                                                            {item.isOverdue ? (
                                                                <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-red-50 text-red-700 text-[11px] font-[k-medium]">
                                                                    เกินกำหนด
                                                                </span>
                                                            ) : (
                                                                <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[11px] font-[k-medium]">
                                                                    กำลังยืม
                                                                </span>
                                                            )}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </motion.div>
                        </>
                    ) : null}
                </main>

                {/* ==================== Add Member Modal ==================== */}
                <Dialog
                    open={isMemberModalOpen}
                    onOpenChange={(open) => {
                        if (!memberSubmitting) setIsMemberModalOpen(open)
                    }}
                >
                    <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl bg-white text-[#1d1d1f] border border-black/[0.08] p-6 sm:p-7 shadow-2xl">
                        <div className="flex items-center gap-3 mb-1">
                            <div className="size-10 rounded-2xl bg-blue-500/10 text-blue-600 flex items-center justify-center shrink-0">
                                <UserPlus className="size-5" />
                            </div>
                            <div>
                                <DialogTitle className="font-[k-medium] text-lg text-[#1d1d1f]">
                                    เพิ่มสมาชิกห้องสมุด (Member)
                                </DialogTitle>
                                <DialogDescription className="font-[k-light] text-xs text-[#86868b]">
                                    ลงทะเบียนสมาชิกใหม่สำหรับยืม-คืนหนังสือในห้องสมุด
                                </DialogDescription>
                            </div>
                        </div>

                        <form onSubmit={handleCreateMemberSubmit} className="mt-4 space-y-4">
                            {memberFormError && (
                                <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 flex items-center gap-2 text-xs font-[k-regular] text-red-700">
                                    <AlertCircle className="size-4 shrink-0" />
                                    <span>{memberFormError}</span>
                                </div>
                            )}

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                <div className="space-y-1.5">
                                    <label className="block font-[k-medium] text-xs text-[#1d1d1f]">
                                        รหัสบาร์โค้ด / รหัสสมาชิก <span className="text-red-500">*</span>
                                    </label>
                                    <div className="relative">
                                        <Barcode className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#86868b] pointer-events-none" />
                                        <input
                                            type="text"
                                            maxLength={20}
                                            autoFocus
                                            required
                                            value={memberForm.barcode_nmbr}
                                            onChange={(e) =>
                                                setMemberForm((prev) => ({ ...prev, barcode_nmbr: e.target.value }))
                                            }
                                            placeholder="เช่น 67001 หรือยิงบาร์โค้ด"
                                            className="w-full h-10 pl-9 pr-3 rounded-xl bg-[#f5f5f7] focus:bg-white border border-black/[0.08] focus:border-blue-500 text-xs font-mono text-[#1d1d1f] outline-none transition-colors"
                                        />
                                    </div>
                                </div>

                                <div className="space-y-1.5">
                                    <label className="block font-[k-medium] text-xs text-[#1d1d1f]">
                                        ประเภทสมาชิก <span className="text-red-500">*</span>
                                    </label>
                                    <select
                                        value={memberForm.classification}
                                        onChange={(e) =>
                                            setMemberForm((prev) => ({
                                                ...prev,
                                                classification: Number(e.target.value),
                                            }))
                                        }
                                        className="w-full h-10 px-3 rounded-xl bg-[#f5f5f7] focus:bg-white border border-black/[0.08] focus:border-blue-500 text-xs font-[k-regular] text-[#1d1d1f] outline-none transition-colors"
                                    >
                                        {classificationOptions.map((c) => (
                                            <option key={c.code} value={c.code}>
                                                {c.description}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                <div className="space-y-1.5">
                                    <label className="block font-[k-medium] text-xs text-[#1d1d1f]">
                                        ชื่อ <span className="text-red-500">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        maxLength={50}
                                        required
                                        value={memberForm.first_name}
                                        onChange={(e) =>
                                            setMemberForm((prev) => ({ ...prev, first_name: e.target.value }))
                                        }
                                        placeholder="กรอกชื่อจริง"
                                        className="w-full h-10 px-3 rounded-xl bg-[#f5f5f7] focus:bg-white border border-black/[0.08] focus:border-blue-500 text-xs font-[k-regular] text-[#1d1d1f] outline-none transition-colors"
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <label className="block font-[k-medium] text-xs text-[#1d1d1f]">
                                        นามสกุล
                                    </label>
                                    <input
                                        type="text"
                                        maxLength={50}
                                        value={memberForm.last_name}
                                        onChange={(e) =>
                                            setMemberForm((prev) => ({ ...prev, last_name: e.target.value }))
                                        }
                                        placeholder="กรอกนามสกุล"
                                        className="w-full h-10 px-3 rounded-xl bg-[#f5f5f7] focus:bg-white border border-black/[0.08] focus:border-blue-500 text-xs font-[k-regular] text-[#1d1d1f] outline-none transition-colors"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                <div className="space-y-1.5">
                                    <label className="block font-[k-medium] text-xs text-[#1d1d1f]">
                                        เบอร์โทรศัพท์
                                    </label>
                                    <input
                                        type="tel"
                                        maxLength={15}
                                        value={memberForm.home_phone}
                                        onChange={(e) =>
                                            setMemberForm((prev) => ({ ...prev, home_phone: e.target.value }))
                                        }
                                        placeholder="เช่น 0812345678"
                                        className="w-full h-10 px-3 rounded-xl bg-[#f5f5f7] focus:bg-white border border-black/[0.08] focus:border-blue-500 text-xs font-[k-regular] text-[#1d1d1f] outline-none transition-colors"
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <label className="block font-[k-medium] text-xs text-[#1d1d1f]">
                                        อีเมล
                                    </label>
                                    <input
                                        type="email"
                                        maxLength={128}
                                        value={memberForm.email}
                                        onChange={(e) =>
                                            setMemberForm((prev) => ({ ...prev, email: e.target.value }))
                                        }
                                        placeholder="example@school.ac.th"
                                        className="w-full h-10 px-3 rounded-xl bg-[#f5f5f7] focus:bg-white border border-black/[0.08] focus:border-blue-500 text-xs font-[k-regular] text-[#1d1d1f] outline-none transition-colors"
                                    />
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <label className="block font-[k-medium] text-xs text-[#1d1d1f]">
                                    ระดับชั้น / ที่อยู่ / หมายเหตุ
                                </label>
                                <textarea
                                    rows={2}
                                    value={memberForm.address}
                                    onChange={(e) =>
                                        setMemberForm((prev) => ({ ...prev, address: e.target.value }))
                                    }
                                    placeholder="เช่น ป.6/1 หรือรายละเอียดติดต่อเพิ่มเติม"
                                    className="w-full p-3 rounded-xl bg-[#f5f5f7] focus:bg-white border border-black/[0.08] focus:border-blue-500 text-xs font-[k-regular] text-[#1d1d1f] outline-none transition-colors resize-none"
                                />
                            </div>

                            <div className="pt-2 flex items-center justify-end gap-2">
                                <button
                                    type="button"
                                    disabled={memberSubmitting}
                                    onClick={() => setIsMemberModalOpen(false)}
                                    className="h-10 px-4 rounded-full bg-black/[0.05] hover:bg-black/[0.09] text-xs font-[k-medium] text-[#1d1d1f] cursor-pointer transition-colors disabled:opacity-50"
                                >
                                    ยกเลิก
                                </button>
                                <button
                                    type="submit"
                                    disabled={memberSubmitting}
                                    className="h-10 px-5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-[k-medium] inline-flex items-center gap-2 cursor-pointer transition-all active:scale-95 disabled:opacity-60"
                                >
                                    {memberSubmitting ? (
                                        <>
                                            <Loader2 className="size-3.5 animate-spin" />
                                            <span>กำลังบันทึก...</span>
                                        </>
                                    ) : (
                                        <>
                                            <UserPlus className="size-3.5" />
                                            <span>บันทึกสมาชิก</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    </DialogContent>
                </Dialog>

                {/* ==================== Add Staff Modal ==================== */}
                <Dialog
                    open={isStaffModalOpen}
                    onOpenChange={(open) => {
                        if (!staffSubmitting) setIsStaffModalOpen(open)
                    }}
                >
                    <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto rounded-3xl bg-white text-[#1d1d1f] border border-black/[0.08] p-6 sm:p-7 shadow-2xl">
                        <div className="flex items-center gap-3 mb-1">
                            <div className="size-10 rounded-2xl bg-purple-500/10 text-purple-600 flex items-center justify-center shrink-0">
                                <ShieldPlus className="size-5" />
                            </div>
                            <div>
                                <DialogTitle className="font-[k-medium] text-lg text-[#1d1d1f]">
                                    เพิ่มเจ้าหน้าที่ระบบ (Staff)
                                </DialogTitle>
                                <DialogDescription className="font-[k-light] text-xs text-[#86868b]">
                                    เพิ่มบัญชีผู้ปฏิบัติงานสำหรับการลงรายการหรือให้บริการยืม-คืน
                                </DialogDescription>
                            </div>
                        </div>

                        <form onSubmit={handleCreateStaffSubmit} className="mt-4 space-y-4">
                            {staffFormError && (
                                <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 flex items-center gap-2 text-xs font-[k-regular] text-red-700">
                                    <AlertCircle className="size-4 shrink-0" />
                                    <span>{staffFormError}</span>
                                </div>
                            )}

                            <div className="space-y-1.5">
                                <label className="block font-[k-medium] text-xs text-[#1d1d1f]">
                                    Username / รหัสนักศึกษา (ใช้เข้าสู่ระบบ) <span className="text-red-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    maxLength={20}
                                    autoFocus
                                    required
                                    value={staffForm.username}
                                    onChange={(e) =>
                                        setStaffForm((prev) => ({ ...prev, username: e.target.value }))
                                    }
                                    placeholder="เช่น 670110xxx หรือครูบรรณารักษ์"
                                    className="w-full h-10 px-3 rounded-xl bg-[#f5f5f7] focus:bg-white border border-black/[0.08] focus:border-purple-500 text-xs font-mono text-[#1d1d1f] outline-none transition-colors"
                                />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                <div className="space-y-1.5">
                                    <label className="block font-[k-medium] text-xs text-[#1d1d1f]">
                                        ชื่อที่แสดงในระบบ <span className="text-red-500">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        maxLength={30}
                                        required
                                        value={staffForm.last_name}
                                        onChange={(e) =>
                                            setStaffForm((prev) => ({ ...prev, last_name: e.target.value }))
                                        }
                                        placeholder="เช่น ชื่อเล่น หรือ ชื่อเรียก"
                                        className="w-full h-10 px-3 rounded-xl bg-[#f5f5f7] focus:bg-white border border-black/[0.08] focus:border-purple-500 text-xs font-[k-regular] text-[#1d1d1f] outline-none transition-colors"
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <label className="block font-[k-medium] text-xs text-[#1d1d1f]">
                                        ชื่อจริงเพิ่มเติม (ไม่บังคับ)
                                    </label>
                                    <input
                                        type="text"
                                        maxLength={30}
                                        value={staffForm.first_name}
                                        onChange={(e) =>
                                            setStaffForm((prev) => ({ ...prev, first_name: e.target.value }))
                                        }
                                        placeholder="ชื่อ-นามสกุลจริง"
                                        className="w-full h-10 px-3 rounded-xl bg-[#f5f5f7] focus:bg-white border border-black/[0.08] focus:border-purple-500 text-xs font-[k-regular] text-[#1d1d1f] outline-none transition-colors"
                                    />
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <label className="block font-[k-medium] text-xs text-[#1d1d1f]">
                                    ระดับสิทธิ์การใช้งาน (Role)
                                </label>
                                <div className="grid grid-cols-2 gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setStaffForm((prev) => ({ ...prev, role: 0 }))}
                                        className={cn(
                                            "h-10 px-3 rounded-xl border text-xs font-[k-medium] cursor-pointer transition-all",
                                            staffForm.role === 0
                                                ? "bg-[#1d1d1f] text-white border-[#1d1d1f]"
                                                : "bg-[#f5f5f7] text-[#1d1d1f] border-black/[0.08] hover:bg-black/[0.06]"
                                        )}
                                    >
                                        Role 0 • เจ้าหน้าที่ทั่วไป
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setStaffForm((prev) => ({ ...prev, role: 1 }))}
                                        className={cn(
                                            "h-10 px-3 rounded-xl border text-xs font-[k-medium] cursor-pointer transition-all",
                                            staffForm.role === 1
                                                ? "bg-purple-600 text-white border-purple-600"
                                                : "bg-[#f5f5f7] text-[#1d1d1f] border-black/[0.08] hover:bg-black/[0.06]"
                                        )}
                                    >
                                        Role 1 • ผู้ดูแลระบบ
                                    </button>
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <label className="block font-[k-medium] text-xs text-[#1d1d1f]">
                                    รหัสผ่าน (ไม่บังคับ)
                                </label>
                                <input
                                    type="password"
                                    value={staffForm.pwd}
                                    onChange={(e) =>
                                        setStaffForm((prev) => ({ ...prev, pwd: e.target.value }))
                                    }
                                    placeholder="เว้นว่างเพื่อใช้ค่าเริ่มต้นของระบบ"
                                    className="w-full h-10 px-3 rounded-xl bg-[#f5f5f7] focus:bg-white border border-black/[0.08] focus:border-purple-500 text-xs font-[k-regular] text-[#1d1d1f] outline-none transition-colors"
                                />
                            </div>

                            <div className="pt-2 flex items-center justify-end gap-2">
                                <button
                                    type="button"
                                    disabled={staffSubmitting}
                                    onClick={() => setIsStaffModalOpen(false)}
                                    className="h-10 px-4 rounded-full bg-black/[0.05] hover:bg-black/[0.09] text-xs font-[k-medium] text-[#1d1d1f] cursor-pointer transition-colors disabled:opacity-50"
                                >
                                    ยกเลิก
                                </button>
                                <button
                                    type="submit"
                                    disabled={staffSubmitting}
                                    className="h-10 px-5 rounded-full bg-purple-600 hover:bg-purple-700 text-white text-xs font-[k-medium] inline-flex items-center gap-2 cursor-pointer transition-all active:scale-95 disabled:opacity-60"
                                >
                                    {staffSubmitting ? (
                                        <>
                                            <Loader2 className="size-3.5 animate-spin" />
                                            <span>กำลังบันทึก...</span>
                                        </>
                                    ) : (
                                        <>
                                            <ShieldPlus className="size-3.5" />
                                            <span>บันทึกเจ้าหน้าที่</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    </DialogContent>
                </Dialog>

                {/* ==================== All Members List Modal ==================== */}
                <Dialog open={isMembersListOpen} onOpenChange={setIsMembersListOpen}>
                    <DialogContent className="sm:max-w-3xl max-h-[88vh] flex flex-col p-0 gap-0 overflow-hidden rounded-3xl bg-white text-[#1d1d1f] border border-black/[0.08] shadow-2xl">
                        <div className="px-6 py-5 border-b border-black/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-3 pr-12 shrink-0">
                            <div className="flex items-center gap-3">
                                <div className="size-10 rounded-2xl bg-blue-500/10 text-blue-600 flex items-center justify-center shrink-0">
                                    <Users className="size-5" />
                                </div>
                                <div>
                                    <DialogTitle className="font-[k-medium] text-lg text-[#1d1d1f]">
                                        รายชื่อสมาชิกทั้งหมด ({membersList.length.toLocaleString()} คน)
                                    </DialogTitle>
                                    <DialogDescription className="font-[k-light] text-xs text-[#86868b]">
                                        แสดงข้อมูลสมาชิกทั้งหมดที่ลงทะเบียนในระบบห้องสมุด
                                    </DialogDescription>
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={() => {
                                    setIsMembersListOpen(false)
                                    handleOpenMemberModal()
                                }}
                                className="h-9 px-3.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-[k-medium] inline-flex items-center gap-1.5 self-start sm:self-auto cursor-pointer transition-all active:scale-95 shrink-0"
                            >
                                <UserPlus className="size-3.5" />
                                <span>เพิ่มสมาชิก</span>
                            </button>
                        </div>

                        <div className="px-6 py-3 border-b border-black/[0.05] bg-[#f5f5f7]/60 shrink-0">
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#86868b] pointer-events-none" />
                                <input
                                    type="text"
                                    value={membersSearch}
                                    onChange={(e) => setMembersSearch(e.target.value)}
                                    placeholder="ค้นหาชื่อสมาชิก, บาร์โค้ด, ประเภท, เบอร์โทร..."
                                    className="w-full h-9 pl-9 pr-8 rounded-xl bg-white border border-black/[0.08] focus:border-blue-500 text-xs font-[k-regular] text-[#1d1d1f] outline-none transition-colors"
                                />
                                {membersSearch && (
                                    <button
                                        type="button"
                                        onClick={() => setMembersSearch("")}
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#86868b] hover:text-[#1d1d1f] cursor-pointer"
                                    >
                                        <X className="size-3.5" />
                                    </button>
                                )}
                            </div>
                        </div>

                        <div className="flex-1 overflow-y-auto px-6 py-4">
                            {membersListLoading ? (
                                <div className="py-16 flex flex-col items-center justify-center gap-2.5 text-xs font-[k-regular] text-[#86868b]">
                                    <Loader2 className="size-6 animate-spin text-blue-600" />
                                    <span>กำลังโหลดรายชื่อสมาชิก...</span>
                                </div>
                            ) : (() => {
                                const q = membersSearch.trim().toLowerCase()
                                const filtered = q
                                    ? membersList.filter(
                                          (m) =>
                                              m.fullName.toLowerCase().includes(q) ||
                                              m.barcode_nmbr.toLowerCase().includes(q) ||
                                              m.classificationName.toLowerCase().includes(q) ||
                                              (m.home_phone || "").toLowerCase().includes(q) ||
                                              (m.email || "").toLowerCase().includes(q)
                                      )
                                    : membersList

                                if (filtered.length === 0) {
                                    return (
                                        <div className="py-14 text-center space-y-2">
                                            <Users className="size-8 text-[#86868b]/50 mx-auto" />
                                            <p className="font-[k-medium] text-sm text-[#1d1d1f]">
                                                {q ? "ไม่พบสมาชิกที่ตรงกับคำค้นหา" : "ยังไม่มีรายชื่อสมาชิกในระบบ"}
                                            </p>
                                        </div>
                                    )
                                }

                                return (
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left border-collapse">
                                            <thead>
                                                <tr className="border-b border-black/[0.06] text-[11px] font-[k-medium] text-[#86868b]">
                                                    <th className="pb-2.5 pr-3">รหัสบาร์โค้ด</th>
                                                    <th className="pb-2.5 pr-3">ชื่อ - นามสกุล</th>
                                                    <th className="pb-2.5 pr-3">ประเภท</th>
                                                    <th className="pb-2.5 pr-3">กำลังยืม</th>
                                                    <th className="pb-2.5 pr-3">ติดต่อ</th>
                                                    <th className="pb-2.5 text-right">สถานะ</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-black/[0.05] text-xs font-[k-regular]">
                                                {filtered.map((m) => {
                                                    const isActive = (m.is_active || "Y").trim().toUpperCase() !== "N"
                                                    return (
                                                        <tr key={m.mbrid} className="hover:bg-black/[0.02]">
                                                            <td className="py-3 pr-3 font-mono text-[11px] text-[#1d1d1f] whitespace-nowrap">
                                                                {m.barcode_nmbr}
                                                            </td>
                                                            <td className="py-3 pr-3 font-[k-medium] text-[#1d1d1f]">
                                                                <div>{m.fullName}</div>
                                                                {m.address && (
                                                                    <div className="text-[11px] font-[k-light] text-[#86868b] truncate max-w-[200px]">
                                                                        {m.address}
                                                                    </div>
                                                                )}
                                                            </td>
                                                            <td className="py-3 pr-3 whitespace-nowrap text-[#515154]">
                                                                {m.classificationName}
                                                            </td>
                                                            <td className="py-3 pr-3 whitespace-nowrap">
                                                                {m.activeBorrowCount > 0 ? (
                                                                    <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[11px] font-[k-medium]">
                                                                        {m.activeBorrowCount} เล่ม
                                                                    </span>
                                                                ) : (
                                                                    <span className="text-[#86868b]">-</span>
                                                                )}
                                                            </td>
                                                            <td className="py-3 pr-3 text-[11px] text-[#86868b] whitespace-nowrap">
                                                                {m.home_phone || m.email || "-"}
                                                            </td>
                                                            <td className="py-3 text-right whitespace-nowrap">
                                                                {isActive ? (
                                                                    <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-[k-medium]">
                                                                        ใช้งานปกติ
                                                                    </span>
                                                                ) : (
                                                                    <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-red-50 text-red-700 text-[11px] font-[k-medium]">
                                                                        ถูกระงับ
                                                                    </span>
                                                                )}
                                                            </td>
                                                        </tr>
                                                    )
                                                })}
                                            </tbody>
                                        </table>
                                    </div>
                                )
                            })()}
                        </div>
                    </DialogContent>
                </Dialog>

                {/* ==================== All Books List Modal ==================== */}
                <Dialog open={isBooksListOpen} onOpenChange={setIsBooksListOpen}>
                    <DialogContent className="sm:max-w-4xl max-h-[88vh] flex flex-col p-0 gap-0 overflow-hidden rounded-3xl bg-white text-[#1d1d1f] border border-black/[0.08] shadow-2xl">
                        <div className="px-6 py-5 border-b border-black/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-3 pr-12 shrink-0">
                            <div className="flex items-center gap-3">
                                <div className="size-10 rounded-2xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center shrink-0">
                                    <BookOpen className="size-5" />
                                </div>
                                <div>
                                    <DialogTitle className="font-[k-medium] text-lg text-[#1d1d1f]">
                                        รายการหนังสือทั้งหมด ({booksList.length.toLocaleString()} เรื่อง)
                                    </DialogTitle>
                                    <DialogDescription className="font-[k-light] text-xs text-[#86868b]">
                                        แสดงชื่อหนังสือ ผู้แต่ง เลขเรียกหนังสือ จำนวนตัวเล่ม และสถานะทั้งหมดในระบบ
                                    </DialogDescription>
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={() => router.push("/catalog")}
                                className="h-9 px-3.5 rounded-full bg-[#1d1d1f] hover:bg-black/80 text-white text-xs font-[k-medium] inline-flex items-center gap-1.5 self-start sm:self-auto cursor-pointer transition-all active:scale-95 shrink-0"
                            >
                                <Library className="size-3.5" />
                                <span>จัดการทรัพยากร</span>
                            </button>
                        </div>

                        <div className="px-6 py-3 border-b border-black/[0.05] bg-[#f5f5f7]/60 shrink-0">
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#86868b] pointer-events-none" />
                                <input
                                    type="text"
                                    value={booksSearch}
                                    onChange={(e) => setBooksSearch(e.target.value)}
                                    placeholder="ค้นหาชื่อหนังสือ, ผู้แต่ง, เลขเรียกหนังสือ, บาร์โค้ด, หมวดหมู่..."
                                    className="w-full h-9 pl-9 pr-8 rounded-xl bg-white border border-black/[0.08] focus:border-indigo-500 text-xs font-[k-regular] text-[#1d1d1f] outline-none transition-colors"
                                />
                                {booksSearch && (
                                    <button
                                        type="button"
                                        onClick={() => setBooksSearch("")}
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#86868b] hover:text-[#1d1d1f] cursor-pointer"
                                    >
                                        <X className="size-3.5" />
                                    </button>
                                )}
                            </div>
                        </div>

                        <div className="flex-1 overflow-y-auto px-6 py-4">
                            {booksListLoading ? (
                                <div className="py-16 flex flex-col items-center justify-center gap-2.5 text-xs font-[k-regular] text-[#86868b]">
                                    <Loader2 className="size-6 animate-spin text-indigo-600" />
                                    <span>กำลังโหลดรายการหนังสือทั้งหมด...</span>
                                </div>
                            ) : (() => {
                                const q = booksSearch.trim().toLowerCase()
                                const filtered = q
                                    ? booksList.filter(
                                          (b) =>
                                              b.title.toLowerCase().includes(q) ||
                                              b.author.toLowerCase().includes(q) ||
                                              b.callNumber.toLowerCase().includes(q) ||
                                              b.collection.toLowerCase().includes(q) ||
                                              b.material.toLowerCase().includes(q) ||
                                              b.barcodes.some((code) => code.toLowerCase().includes(q))
                                      )
                                    : booksList

                                if (filtered.length === 0) {
                                    return (
                                        <div className="py-14 text-center space-y-2">
                                            <BookOpen className="size-8 text-[#86868b]/50 mx-auto" />
                                            <p className="font-[k-medium] text-sm text-[#1d1d1f]">
                                                {q ? "ไม่พบหนังสือที่ตรงกับคำค้นหา" : "ยังไม่มีรายการหนังสือในระบบ"}
                                            </p>
                                        </div>
                                    )
                                }

                                return (
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left border-collapse">
                                            <thead>
                                                <tr className="border-b border-black/[0.06] text-[11px] font-[k-medium] text-[#86868b]">
                                                    <th className="pb-2.5 pr-3">หนังสือ</th>
                                                    <th className="pb-2.5 pr-3">เลขเรียก</th>
                                                    <th className="pb-2.5 pr-3">หมวดหมู่</th>
                                                    <th className="pb-2.5 pr-3 text-center">ตัวเล่ม</th>
                                                    <th className="pb-2.5 pr-3">สถานะ</th>
                                                    <th className="pb-2.5 text-right">ดู</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-black/[0.05] text-xs font-[k-regular]">
                                                {filtered.map((b) => (
                                                    <tr
                                                        key={b.bibid}
                                                        onClick={() => router.push(`/book/${b.bibid}`)}
                                                        className="hover:bg-black/[0.02] cursor-pointer group"
                                                    >
                                                        <td className="py-3 pr-3">
                                                            <div className="flex items-center gap-3 min-w-0">
                                                                <img
                                                                    src={resolveBookCoverUrl(b.has_cover, b.cover_path)}
                                                                    onError={(e) => {
                                                                        e.currentTarget.onerror = null
                                                                        e.currentTarget.src = "/cover.png"
                                                                    }}
                                                                    alt={b.title}
                                                                    className="w-9 h-12 rounded-md object-cover border border-black/[0.06] shrink-0 bg-[#f5f5f7]"
                                                                />
                                                                <div className="min-w-0 max-w-[260px]">
                                                                    <div className="font-[k-medium] text-[#1d1d1f] group-hover:text-indigo-600 transition-colors truncate">
                                                                        {b.title}
                                                                    </div>
                                                                    <div className="text-[11px] font-[k-light] text-[#86868b] truncate">
                                                                        {b.author}
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </td>
                                                        <td className="py-3 pr-3 font-mono text-[11px] text-[#515154] whitespace-nowrap">
                                                            {b.callNumber}
                                                        </td>
                                                        <td className="py-3 pr-3 text-[11px] text-[#515154] whitespace-nowrap">
                                                            {b.collection}
                                                        </td>
                                                        <td className="py-3 pr-3 text-center whitespace-nowrap">
                                                            <span
                                                                className={cn(
                                                                    "inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-[k-medium]",
                                                                    b.availableCount > 0
                                                                        ? "bg-emerald-50 text-emerald-700"
                                                                        : "bg-amber-50 text-amber-700"
                                                                )}
                                                            >
                                                                ว่าง {b.availableCount}/{b.copyCount}
                                                            </span>
                                                        </td>
                                                        <td className="py-3 pr-3 whitespace-nowrap">
                                                            <span
                                                                className={cn(
                                                                    "inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-[k-medium]",
                                                                    b.status === "เสร็จสิ้น"
                                                                        ? "bg-emerald-50 text-emerald-700"
                                                                        : "bg-orange-50 text-orange-700"
                                                                )}
                                                            >
                                                                {b.status}
                                                            </span>
                                                        </td>
                                                        <td className="py-3 text-right whitespace-nowrap">
                                                            <ExternalLink className="size-3.5 text-[#86868b] group-hover:text-indigo-600 inline-block" />
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )
                            })()}
                        </div>
                    </DialogContent>
                </Dialog>
            </div>
        </TooltipProvider>
    )
}
