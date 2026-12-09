'use client'

import React from "react"
import { useRouter } from "next/navigation"
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarGroup,
    SidebarGroupContent,
    SidebarGroupLabel,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarRail,
    SidebarSeparator,
} from "@/components/ui/sidebar"
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { toast } from "sonner"
import {
    BookPlus,
    ChevronsUpDown,
    History,
    LogOut,
    Moon,
} from "lucide-react"

export type CatalogSidebarActiveKey = "catalog" | "history" | "midnight-rules"

export interface CatalogSidebarUser {
    username?: string
    last_name?: string
    name?: string
    initials?: string
    avatar?: string
}

interface CatalogSidebarProps {
    activeKey: CatalogSidebarActiveKey
    user?: CatalogSidebarUser | null
    displayName?: string
    displayUsername?: string
    onSelectCatalog?: () => void
    onSelectMidnightRules?: () => void
}

export function CatalogSidebar({
    activeKey,
    user,
    displayName,
    displayUsername,
    onSelectCatalog,
    onSelectMidnightRules,
}: CatalogSidebarProps) {
    const router = useRouter()

    const resolvedName =
        displayName || user?.last_name || user?.name || user?.username || "กำลังโหลด..."
    const resolvedUsername = displayUsername || user?.username || "กำลังโหลด..."
    const resolvedInitials =
        user?.initials ||
        (resolvedUsername && resolvedUsername !== "กำลังโหลด..."
            ? resolvedUsername.slice(0, 2).toUpperCase()
            : "LI")

    const handleLogout = () => {
        const logoutPromise = new Promise<string>((resolve) => {
            setTimeout(() => {
                localStorage.removeItem("token")
                resolve("ออกจากระบบเรียบร้อยแล้ว")
                router.replace("/login")
            }, 1000)
        })

        toast.promise(logoutPromise, {
            loading: "กำลังออกจากระบบ...",
            success: (msg: string) => msg,
            error: () => "ไม่สามารถออกจากระบบได้",
            position: "bottom-right",
        })
    }

    return (
        <Sidebar collapsible="icon" className="border-r border-sidebar-border">
            <SidebarHeader className="border-b border-sidebar-border p-3">
                <div className="flex items-center gap-2.5 overflow-hidden">
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-transparent text-primary-foreground shadow-sm">
                        <img src="/cmulogo.png" alt="CMU Logo" />
                    </div>
                    <div className="grid flex-1 text-left text-sm leading-tight group-data-[collapsible=icon]:hidden">
                        <span className="truncate font-semibold font-[k-medium] text-[16px] text-sidebar-foreground">
                            LIS CMU CATALOGING
                        </span>
                        <span className="truncate text-xs text-muted-foreground font-[k-light]">
                            สารสนเทศศึกษา
                        </span>
                    </div>
                </div>
            </SidebarHeader>

            <SidebarContent className="px-2 py-2">
                {/* กลุ่มเมนู: ระบบลงรายการหนังสือ */}
                <SidebarGroup>
                    <SidebarGroupLabel className="font-[k-medium] text-xs text-sidebar-foreground/70 group-data-[collapsible=icon]:hidden">
                        ระบบลงรายการ (Cataloging)
                    </SidebarGroupLabel>
                    <SidebarGroupContent>
                        <SidebarMenu>
                            <SidebarMenuItem>
                                <SidebarMenuButton
                                    isActive={activeKey === "catalog"}
                                    onClick={() => {
                                        if (onSelectCatalog) {
                                            onSelectCatalog()
                                        } else {
                                            router.push("/catalog")
                                        }
                                    }}
                                    tooltip="ระบบลงรายการหนังสือ"
                                    className="cursor-pointer font-[k-medium]"
                                >
                                    <BookPlus className="size-4" />
                                    <span>ลงรายการ</span>
                                </SidebarMenuButton>
                            </SidebarMenuItem>
                        </SidebarMenu>
                    </SidebarGroupContent>
                </SidebarGroup>

                <SidebarSeparator className="my-2" />

                {/* กลุ่มเมนู: จัดการและรายงาน */}
                <SidebarGroup>
                    <SidebarGroupLabel className="font-[k-medium] text-xs text-sidebar-foreground/70 group-data-[collapsible=icon]:hidden">
                        รายงาน & การตั้งค่า
                    </SidebarGroupLabel>
                    <SidebarGroupContent>
                        <SidebarMenu>
                            <SidebarMenuItem>
                                <SidebarMenuButton
                                    isActive={activeKey === "history"}
                                    onClick={() => {
                                        if (activeKey !== "history") {
                                            router.push("/history")
                                        }
                                    }}
                                    tooltip="ประวัติการลงรายการ"
                                    className="cursor-pointer font-[k-regular]"
                                >
                                    <History className="size-4" />
                                    <span>ประวัติการลงรายการ</span>
                                </SidebarMenuButton>
                            </SidebarMenuItem>
                            <SidebarMenuItem>
                                <SidebarMenuButton
                                    isActive={activeKey === "midnight-rules"}
                                    onClick={() => {
                                        if (onSelectMidnightRules) {
                                            onSelectMidnightRules()
                                        } else {
                                            router.push("/catalog?tab=midnight-rules")
                                        }
                                    }}
                                    tooltip="กฎการลงหนังสือหลังเที่ยงคืน"
                                    className="cursor-pointer font-[k-regular]"
                                >
                                    <Moon className="size-4" />
                                    <span>กฎการลงหนังสือหลังเที่ยงคืน</span>
                                </SidebarMenuButton>
                            </SidebarMenuItem>
                        </SidebarMenu>
                    </SidebarGroupContent>
                </SidebarGroup>
            </SidebarContent>

            <SidebarFooter className="border-t border-sidebar-border p-2">
                <SidebarMenu>
                    <SidebarMenuItem>
                        <DropdownMenu>
                            <DropdownMenuTrigger
                                render={
                                    <SidebarMenuButton
                                        size="lg"
                                        className="w-full cursor-pointer data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
                                    >
                                        <div className="relative">
                                            <Avatar className="size-8 rounded-lg border border-sidebar-border">
                                                <AvatarImage src={user?.avatar} alt={resolvedName} />
                                                <AvatarFallback
                                                    suppressHydrationWarning
                                                    className="rounded-lg bg-primary/10 text-primary font-[k-medium] text-xs"
                                                >
                                                    {resolvedInitials}
                                                </AvatarFallback>
                                            </Avatar>
                                            <span className="absolute bottom-0 right-0 size-2.5 rounded-full bg-emerald-500 ring-2 ring-background" />
                                        </div>

                                        <div className="grid flex-1 text-left text-sm leading-tight group-data-[collapsible=icon]:hidden">
                                            <span className="truncate font-semibold font-[k-medium] text-[13px] flex items-center gap-1.5">
                                                <span suppressHydrationWarning>{resolvedName}</span>
                                            </span>
                                            <span
                                                suppressHydrationWarning
                                                className="truncate text-xs font-[k-regular] text-gray-500"
                                            >
                                                {resolvedUsername}
                                            </span>
                                        </div>

                                        <ChevronsUpDown className="ml-auto size-4 text-muted-foreground group-data-[collapsible=icon]:hidden" />
                                    </SidebarMenuButton>
                                }
                            />

                            <DropdownMenuContent
                                className="w-64 rounded-lg p-2"
                                side="top"
                                align="start"
                                sideOffset={8}
                            >
                                <div className="flex items-center gap-3 p-2">
                                    <Avatar className="size-10 rounded-lg border">
                                        <AvatarImage src={user?.avatar} alt={resolvedName} />
                                        <AvatarFallback
                                            suppressHydrationWarning
                                            className="rounded-lg bg-primary/10 text-primary font-[k-medium]"
                                        >
                                            {resolvedInitials}
                                        </AvatarFallback>
                                    </Avatar>
                                    <div className="grid flex-1 text-left text-sm leading-tight">
                                        <span
                                            suppressHydrationWarning
                                            className="font-semibold font-[k-medium] text-[14px]"
                                        >
                                            {resolvedName}
                                        </span>
                                        <span
                                            suppressHydrationWarning
                                            className="text-xs text-muted-foreground font-[k-regular]"
                                        >
                                            {displayUsername || user?.username || ""}
                                        </span>
                                    </div>
                                </div>

                                <DropdownMenuSeparator />

                                <DropdownMenuItem
                                    onClick={handleLogout}
                                    variant="destructive"
                                    className="cursor-pointer font-[k-medium] text-sm text-destructive"
                                >
                                    <LogOut className="mr-2 size-4" />
                                    <span>ออกจากระบบ</span>
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarFooter>

            <SidebarRail />
        </Sidebar>
    )
}
