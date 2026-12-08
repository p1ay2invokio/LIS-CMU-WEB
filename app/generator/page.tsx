"use client"

import React, { useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import JsBarcode from "jsbarcode"
import { toast } from "sonner"
import { Toaster } from "@/components/ui/sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  AlertTriangle,
  ArrowLeft,
  Barcode,
  CheckCircle2,
  Eye,
  FileText,
  Grid3X3,
  Info,
  Layers,
  Maximize2,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Settings2,
  SlidersHorizontal,
  Trash2,
  ZoomIn,
  ZoomOut,
} from "lucide-react"
import { cn } from "@/lib/utils"

interface ThermalSettings {
  autoRowHeight: boolean
  paperWidth: number
  paperHeight: number
  stickerWidth: number
  stickerHeight: number
  columns: number
  marginTop: number
  marginLeft: number
  gapX: number
  gapY: number
  offsetX: number
  offsetY: number
  showText: boolean
  barHeight: number
  barWidth: number
  fontSize: number
  paddingX: number
  paddingY: number
}

interface PrinterProfile {
  id: string
  name: string
  description: string
  builtIn?: boolean
  settings: ThermalSettings
}

const DEFAULT_SETTINGS: ThermalSettings = {
  autoRowHeight: true,
  paperWidth: 100,
  paperHeight: 150,
  stickerWidth: 32,
  stickerHeight: 25,
  columns: 3,
  marginTop: 0,
  marginLeft: 0,
  gapX: 2,
  gapY: 2,
  offsetX: 0,
  offsetY: 0,
  showText: true,
  barHeight: 12,
  barWidth: 1.6,
  fontSize: 9,
  paddingX: 1.5,
  paddingY: 1.5,
}

const BUILTIN_PROFILES: PrinterProfile[] = [
  {
    id: "label-auto-row-roll",
    name: "LABEL • ปรับความสูงตามจำนวนแถวอัตโนมัติ (ไม่เปลืองสติ๊กเกอร์)",
    description:
      "ฟีดสติ๊กเกอร์เฉพาะจำนวนแถวที่มีจริง (ตั้ง Paper Size เครื่อง LABEL เป็น 100mm x 25mm แนวตั้ง)",
    builtIn: true,
    settings: { ...DEFAULT_SETTINGS, autoRowHeight: true },
  },
  {
    id: "default-thermal-100x150",
    name: "LABEL • แผ่นตายตัว 100×150mm (3 คอลัมน์)",
    description:
      "ฟิกซ์ความสูงหน้าละ 150mm (สำหรับ Paper Size: 100mm x 150mm แนวตั้ง)",
    builtIn: true,
    settings: { ...DEFAULT_SETTINGS, autoRowHeight: false },
  },
  {
    id: "xprinter-gprinter-203dpi",
    name: "Xprinter / Gprinter 203 DPI (ตามจำนวนแถวอัตโนมัติ)",
    description: "ปรับความคมเส้นสำหรับหัวพิมพ์ความร้อน 203 DPI ฟีดตามแถวจริง",
    builtIn: true,
    settings: {
      ...DEFAULT_SETTINGS,
      autoRowHeight: true,
      barWidth: 1.5,
      barHeight: 12.5,
      fontSize: 9,
    },
  },
  {
    id: "tight-gap0-100x150",
    name: "สติ๊กเกอร์ชิดไร้ช่องว่าง Gap 0mm (100×150mm)",
    description: "ไม่มีช่องไฟแนวตั้ง ได้สูงสุด 6 แถว (18 ดวง/แผ่น)",
    builtIn: true,
    settings: {
      ...DEFAULT_SETTINGS,
      autoRowHeight: false,
      paperWidth: 100,
      paperHeight: 150,
      marginTop: 0,
      marginLeft: 1,
      gapX: 1,
      gapY: 0,
    },
  },
]

const STORAGE_PROFILES_KEY = "lis_barcode_printer_profiles_v4"
const STORAGE_ACTIVE_STATE_KEY = "lis_barcode_active_state_v4"

const SAMPLE_INPUT = ["0001", "0002", "0003", "0004"].join("\n")

function isValidCode128(value: string): boolean {
  if (!value) return false
  for (let i = 0; i < value.length; i++) {
    if (value.charCodeAt(i) > 127) {
      return false
    }
  }
  return true
}

interface Code128StickerProps {
  code: string
  settings: ThermalSettings
  showGuide?: boolean
}

function Code128Sticker({
  code,
  settings,
  showGuide = false,
}: Code128StickerProps) {
  const svgRef = useRef<SVGSVGElement | null>(null)
  const [naturalWidthPx, setNaturalWidthPx] = useState<number | null>(null)
  const [renderError, setRenderError] = useState<boolean>(false)

  const valid = useMemo(() => isValidCode128(code), [code])

  const innerHeightMm = Math.max(4, settings.stickerHeight - settings.paddingY * 2)
  const textReserveMm = settings.showText ? Math.max(3.5, settings.fontSize * 0.42 + 1) : 0
  const effectiveBarHeightMm = Math.max(
    4,
    Math.min(settings.barHeight, innerHeightMm - textReserveMm)
  )

  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return

    if (!valid) {
      setRenderError(true)
      while (svg.firstChild) svg.removeChild(svg.firstChild)
      return
    }

    try {
      JsBarcode(svg, code, {
        format: "CODE128",
        displayValue: false,
        margin: 0,
        width: Math.max(0.8, settings.barWidth),
        height: 60,
        background: "transparent",
        lineColor: "#000000",
      })

      svg.setAttribute("shape-rendering", "crispEdges")
      svg.setAttribute("preserveAspectRatio", "none")
      const widthAttr = svg.getAttribute("width")
      if (widthAttr) {
        const parsed = parseFloat(widthAttr)
        if (!Number.isNaN(parsed) && parsed > 0) {
          setNaturalWidthPx(parsed)
        }
      }
      svg.removeAttribute("width")
      svg.removeAttribute("height")

      const rects = svg.querySelectorAll("rect")
      rects.forEach((r) => r.setAttribute("shape-rendering", "crispEdges"))
      setRenderError(false)
    } catch {
      setRenderError(true)
    }
  }, [code, settings.barWidth, valid])

  return (
    <div
      style={{
        width: `${settings.stickerWidth}mm`,
        height: `${settings.stickerHeight}mm`,
        paddingLeft: `${settings.paddingX}mm`,
        paddingRight: `${settings.paddingX}mm`,
        paddingTop: `${settings.paddingY}mm`,
        paddingBottom: `${settings.paddingY}mm`,
        boxSizing: "border-box",
      }}
      className={cn(
        "relative flex flex-col items-center justify-center overflow-hidden bg-white text-black select-none",
        showGuide &&
          "rounded-[1.5mm] outline-1 -outline-offset-1 outline-dashed outline-sky-500/70"
      )}
    >
      {renderError || !valid ? (
        <div className="flex flex-col items-center justify-center text-center px-1">
          <AlertTriangle className="size-3.5 text-amber-600 mb-0.5" />
          <span className="text-[8px] leading-tight font-medium text-red-600 break-all">
            Code128 ไม่รองรับ: {code}
          </span>
        </div>
      ) : (
        <>
          <div
            className="flex w-full items-center justify-center overflow-hidden"
            style={{
              height: `${effectiveBarHeightMm}mm`,
            }}
          >
            <svg
              ref={svgRef}
              style={{
                width: naturalWidthPx ? `${naturalWidthPx}px` : "100%",
                maxWidth: "100%",
                height: `${effectiveBarHeightMm}mm`,
                display: "block",
              }}
            />
          </div>

          {settings.showText && (
            <div
              style={{
                fontSize: `${settings.fontSize}pt`,
                lineHeight: 1.05,
                marginTop: "0.8mm",
              }}
              className="w-full truncate text-center font-mono font-semibold tracking-wider text-black"
            >
              {code}
            </div>
          )}
        </>
      )}
    </div>
  )
}

interface SheetRenderProps {
  codes: string[]
  settings: ThermalSettings
  showGuide?: boolean
  showEmptySlots?: boolean
  isRollStripPreview?: boolean
  maxSlotsPerSheet: number
  isPrintMode?: boolean
}

function ThermalSheet({
  codes,
  settings,
  showGuide = false,
  showEmptySlots = false,
  isRollStripPreview = false,
  maxSlotsPerSheet,
  isPrintMode = false,
}: SheetRenderProps) {
  const targetSlots = isRollStripPreview
    ? settings.columns
    : showEmptySlots
      ? maxSlotsPerSheet
      : 0
  const emptyCount = Math.max(0, targetSlots - codes.length)
  const effectivePageHeightMm = settings.autoRowHeight
    ? settings.stickerHeight
    : settings.paperHeight

  return (
    <div
      className={cn(
        isPrintMode
          ? "thermal-sheet-page bg-white"
          : isRollStripPreview
            ? "relative bg-transparent transition-all"
            : "relative bg-white shadow-xl ring-1 ring-slate-300/90 transition-all"
      )}
      style={{
        width: `${settings.paperWidth}mm`,
        height: isPrintMode
          ? `${Math.max(1, Number((effectivePageHeightMm - 0.15).toFixed(2)))}mm`
          : `${effectivePageHeightMm}mm`,
        boxSizing: "border-box",
        overflow: "hidden",
        position: "relative",
      }}
    >
      <div
        style={{
          paddingTop: `${Math.max(0, settings.autoRowHeight ? 0 : settings.marginTop)}mm`,
          paddingLeft: `${Math.max(0, settings.marginLeft)}mm`,
          transform:
            settings.offsetX !== 0 || settings.offsetY !== 0
              ? `translate(${settings.offsetX}mm, ${settings.offsetY}mm)`
              : undefined,
          display: "grid",
          gridTemplateColumns: `repeat(${Math.max(1, settings.columns)}, ${settings.stickerWidth}mm)`,
          columnGap: `${settings.gapX}mm`,
          rowGap: `${settings.gapY}mm`,
          alignContent: "start",
        }}
      >
        {codes.map((code, idx) => (
          <Code128Sticker
            key={`${idx}-${code}`}
            code={code}
            settings={settings}
            showGuide={showGuide && !isPrintMode}
          />
        ))}

        {!isPrintMode &&
          emptyCount > 0 &&
          Array.from({ length: emptyCount }).map((_, idx) => (
            <div
              key={`empty-${idx}`}
              style={{
                width: `${settings.stickerWidth}mm`,
                height: `${settings.stickerHeight}mm`,
                boxSizing: "border-box",
              }}
              className={cn(
                "flex items-center justify-center rounded-[1.5mm] text-[9px] select-none",
                isRollStripPreview
                  ? "bg-white text-slate-300"
                  : "border border-dashed border-slate-200 bg-slate-50/40 text-slate-300"
              )}
            >
              ดวงว่าง
            </div>
          ))}
      </div>
    </div>
  )
}

export default function BarcodeGeneratorPage() {
  const router = useRouter()

  const [rawInput, setRawInput] = useState<string>(SAMPLE_INPUT)
  const [settings, setSettings] = useState<ThermalSettings>(DEFAULT_SETTINGS)
  const [customProfiles, setCustomProfiles] = useState<PrinterProfile[]>([])
  const [selectedProfileId, setSelectedProfileId] = useState<string>(
    BUILTIN_PROFILES[0].id
  )
  const [isHydrated, setIsHydrated] = useState(false)

  // Preview UI states
  const [zoom, setZoom] = useState<number>(1.15)
  const [showGuides, setShowGuides] = useState<boolean>(true)
  const [showEmptySlots, setShowEmptySlots] = useState<boolean>(false)

  // Save profile dialog
  const [isSaveDialogOpen, setIsSaveDialogOpen] = useState<boolean>(false)
  const [newProfileName, setNewProfileName] = useState<string>("")
  const [isPrintHelpOpen, setIsPrintHelpOpen] = useState<boolean>(false)

  // Load saved profiles & active settings from localStorage
  useEffect(() => {
    try {
      const rawProfiles = localStorage.getItem(STORAGE_PROFILES_KEY)
      if (rawProfiles) {
        const parsed = JSON.parse(rawProfiles)
        if (Array.isArray(parsed)) {
          setCustomProfiles(parsed)
        }
      }

      const rawActive = localStorage.getItem(STORAGE_ACTIVE_STATE_KEY)
      if (rawActive) {
        const parsedActive = JSON.parse(rawActive)
        if (parsedActive?.settings) {
          setSettings({ ...DEFAULT_SETTINGS, ...parsedActive.settings })
        }
        if (parsedActive?.selectedProfileId) {
          setSelectedProfileId(parsedActive.selectedProfileId)
        }
      }
    } catch {
      // ignore localStorage read errors
    } finally {
      setIsHydrated(true)
    }
  }, [])

  // Persist active state
  useEffect(() => {
    if (!isHydrated) return
    try {
      localStorage.setItem(
        STORAGE_ACTIVE_STATE_KEY,
        JSON.stringify({
          selectedProfileId,
          settings,
        })
      )
    } catch {
      // ignore
    }
  }, [settings, selectedProfileId, isHydrated])

  const allProfiles = useMemo(
    () => [...BUILTIN_PROFILES, ...customProfiles],
    [customProfiles]
  )

  const activeProfile = useMemo(
    () => allProfiles.find((p) => p.id === selectedProfileId) || null,
    [allProfiles, selectedProfileId]
  )

  // Parse input lines -> 1 non-empty line = 1 barcode
  const barcodes = useMemo(() => {
    return rawInput
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0)
  }, [rawInput])

  const invalidCodes = useMemo(
    () => barcodes.filter((code) => !isValidCode128(code)),
    [barcodes]
  )

  // Layout math in mm
  const layoutStats = useMemo(() => {
    const cols = Math.max(1, settings.columns)
    const usedWidthMm = Number(
      (
        settings.marginLeft +
        cols * settings.stickerWidth +
        (cols - 1) * settings.gapX
      ).toFixed(2)
    )

    const totalRows = Math.ceil(barcodes.length / cols)

    if (settings.autoRowHeight) {
      // Auto Row Height mode: 1 row = 1 sensor page (100mm x 25mm) so the printer stops immediately after the last row!
      const rowsPerSheet = 1
      const stickersPerSheet = cols
      const sheets: string[][] = []
      if (barcodes.length === 0) {
        sheets.push([])
      } else {
        for (let i = 0; i < barcodes.length; i += cols) {
          sheets.push(barcodes.slice(i, i + cols))
        }
      }
      const visualRollGapMm = settings.gapY > 0 ? settings.gapY : 2
      const dynamicTotalHeightMm =
        totalRows === 0
          ? settings.stickerHeight
          : Number(
              (
                totalRows * settings.stickerHeight +
                Math.max(0, totalRows - 1) * visualRollGapMm
              ).toFixed(2)
            )

      return {
        cols,
        usedWidthMm,
        rowsPerSheet,
        stickersPerSheet,
        totalRows,
        sheets,
        dynamicTotalHeightMm,
        widthOverflow: usedWidthMm > settings.paperWidth + 0.05,
        heightOverflow: false,
      }
    }

    const usableHeightMm = Math.max(0, settings.paperHeight - settings.marginTop)
    const rowsPerSheet = Math.max(
      1,
      Math.floor(
        (usableHeightMm + settings.gapY) /
          Math.max(1, settings.stickerHeight + settings.gapY)
      )
    )
    const stickersPerSheet = cols * rowsPerSheet

    const sheets: string[][] = []
    if (barcodes.length === 0) {
      sheets.push([])
    } else {
      for (let i = 0; i < barcodes.length; i += stickersPerSheet) {
        sheets.push(barcodes.slice(i, i + stickersPerSheet))
      }
    }

    const widthOverflow = usedWidthMm > settings.paperWidth + 0.05
    const heightOverflow =
      settings.marginTop + settings.stickerHeight > settings.paperHeight + 0.05

    return {
      cols,
      usedWidthMm,
      rowsPerSheet,
      stickersPerSheet,
      totalRows,
      sheets,
      dynamicTotalHeightMm: settings.paperHeight,
      widthOverflow,
      heightOverflow,
    }
  }, [barcodes, settings])

  const updateSetting = <K extends keyof ThermalSettings>(
    key: K,
    value: ThermalSettings[K]
  ) => {
    setSettings((prev) => ({
      ...prev,
      [key]: value,
    }))
  }

  const updateNumericSetting = (
    key: keyof ThermalSettings,
    raw: string,
    options: { min?: number; max?: number; allowFloat?: boolean } = {}
  ) => {
    const { min = 0, max = 500, allowFloat = true } = options
    if (raw === "" || raw === "-") {
      updateSetting(key, (min < 0 ? 0 : min) as never)
      return
    }
    const parsed = allowFloat ? parseFloat(raw) : parseInt(raw, 10)
    if (Number.isNaN(parsed)) return
    const clamped = Math.min(max, Math.max(min, parsed))
    updateSetting(key, clamped as never)
  }

  const handleSelectProfile = (profileId: string | null) => {
    if (!profileId) return
    setSelectedProfileId(profileId)
    const found = allProfiles.find((p) => p.id === profileId)
    if (found) {
      setSettings({ ...found.settings })
      toast.success(`เปลี่ยนโปรไฟล์เครื่องพิมพ์เป็น "${found.name}"`)
    }
  }

  const handleSaveNewProfile = () => {
    const trimmed = newProfileName.trim()
    if (!trimmed) {
      toast.error("กรุณาตั้งชื่อโปรไฟล์เครื่องพิมพ์")
      return
    }

    const newProfile: PrinterProfile = {
      id: `custom-${Date.now()}`,
      name: trimmed,
      description: `กระดาษ ${settings.paperWidth}×${settings.paperHeight}mm • สติ๊กเกอร์ ${settings.stickerWidth}×${settings.stickerHeight}mm (${settings.columns} คอลัมน์)`,
      builtIn: false,
      settings: { ...settings },
    }

    const updated = [...customProfiles, newProfile]
    setCustomProfiles(updated)
    setSelectedProfileId(newProfile.id)
    try {
      localStorage.setItem(STORAGE_PROFILES_KEY, JSON.stringify(updated))
    } catch {
      // ignore
    }

    setNewProfileName("")
    setIsSaveDialogOpen(false)
    toast.success(`บันทึกเครื่องพิมพ์ "${trimmed}" เรียบร้อยแล้ว`)
  }

  const handleUpdateCurrentCustomProfile = () => {
    if (!activeProfile || activeProfile.builtIn) return
    const updated = customProfiles.map((p) =>
      p.id === activeProfile.id
        ? {
            ...p,
            description: `กระดาษ ${settings.paperWidth}×${settings.paperHeight}mm • สติ๊กเกอร์ ${settings.stickerWidth}×${settings.stickerHeight}mm (${settings.columns} คอลัมน์)`,
            settings: { ...settings },
          }
        : p
    )
    setCustomProfiles(updated)
    try {
      localStorage.setItem(STORAGE_PROFILES_KEY, JSON.stringify(updated))
    } catch {
      // ignore
    }
    toast.success(`อัปเดตค่าของ "${activeProfile.name}" แล้ว`)
  }

  const handleDeleteCustomProfile = () => {
    if (!activeProfile || activeProfile.builtIn) return
    const name = activeProfile.name
    const updated = customProfiles.filter((p) => p.id !== activeProfile.id)
    setCustomProfiles(updated)
    setSelectedProfileId(BUILTIN_PROFILES[0].id)
    setSettings({ ...BUILTIN_PROFILES[0].settings })
    try {
      localStorage.setItem(STORAGE_PROFILES_KEY, JSON.stringify(updated))
    } catch {
      // ignore
    }
    toast.success(`ลบโปรไฟล์ "${name}" แล้ว`)
  }

  const handleResetDefaults = () => {
    setSelectedProfileId(BUILTIN_PROFILES[0].id)
    setSettings({ ...DEFAULT_SETTINGS })
    toast.info("รีเซ็ตการตั้งค่ากลับเป็นค่าเริ่มต้นแล้ว")
  }

  const handleAutoCenterHorizontal = () => {
    const totalStickersWidth =
      settings.columns * settings.stickerWidth +
      (settings.columns - 1) * settings.gapX
    const leftover = settings.paperWidth - totalStickersWidth
    const centeredMargin = Math.max(0, Number((leftover / 2).toFixed(2)))
    updateSetting("marginLeft", centeredMargin)
    toast.success(`จัดกึ่งกลางแนวนอน (ขอบซ้าย ${centeredMargin} mm)`)
  }

  const handlePrint = () => {
    if (barcodes.length === 0) {
      toast.error("กรุณากรอกรหัสบาร์โค้ดอย่างน้อย 1 บรรทัดก่อนสั่งพิมพ์")
      return
    }
    if (invalidCodes.length > 0) {
      toast.error(
        `พบรหัสที่ไม่รองรับ Code 128 จำนวน ${invalidCodes.length} รายการ (รองรับเฉพาะตัวอักษรภาษาอังกฤษ ตัวเลข และสัญลักษณ์ ASCII)`
      )
      return
    }
    window.print()
  }

  // Dynamic @page & @media print rules for exact millimeter thermal output.
  // In autoRowHeight mode (100x25mm per row) or whenever paperWidth > paperHeight,
  // we omit `size:` inside `@page` so Chromium leaves Windows DEVMODE Orientation untouched (Portrait, NOT Landscape!)
  // and uses the printer's native 100mm x 25mm sensor-aligned row size!
  const pageSizeDirective =
    !settings.autoRowHeight && settings.paperWidth <= settings.paperHeight
      ? `size: ${settings.paperWidth}mm ${settings.paperHeight}mm;`
      : ""

  const dynamicPrintCss = `
    @page {
      ${pageSizeDirective}
      margin: 0mm !important;
    }
    @media print {
      html, body {
        width: ${settings.paperWidth}mm !important;
        height: auto !important;
        min-height: 0 !important;
        margin: 0 !important;
        padding: 0 !important;
        background: #ffffff !important;
        overflow: visible !important;
        display: block !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      #generator-screen-ui,
      [data-sonner-toaster] {
        display: none !important;
      }
      #thermal-print-root {
        display: block !important;
        width: ${settings.paperWidth}mm !important;
        margin: 0 !important;
        padding: 0 !important;
      }
      .thermal-sheet-page {
        page-break-after: always;
        break-after: page;
        page-break-inside: avoid;
        break-inside: avoid;
      }
      .thermal-sheet-page:last-child {
        page-break-after: auto !important;
        break-after: auto !important;
      }
    }
  `

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: dynamicPrintCss }} />
      <Toaster position="top-right" richColors />

      {/* ==================== SCREEN UI ==================== */}
      <div
        id="generator-screen-ui"
        className="min-h-screen bg-slate-50/70 font-[k-regular] text-foreground flex flex-col"
      >
        {/* Top Bar */}
        <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
          <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                size="icon-sm"
                onClick={() => router.back()}
                title="ย้อนกลับ"
                className="cursor-pointer"
              >
                <ArrowLeft className="size-4" />
              </Button>
              <div className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
                <Barcode className="size-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="font-[k-semi-bold] text-base sm:text-lg leading-tight">
                    ระบบสร้างและพิมพ์สติ๊กเกอร์บาร์โค้ด (Thermal Print)
                  </h1>
                  <Badge variant="secondary" className="font-mono text-[11px]">
                    CODE 128
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground font-[k-light]">
                  สำหรับพิมพ์ติดหลังหนังสือ • กระดาษ {settings.paperWidth}×
                  {settings.paperHeight}mm • สติ๊กเกอร์ {settings.stickerWidth}×
                  {settings.stickerHeight}mm ({settings.columns} คอลัมน์)
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsPrintHelpOpen(true)}
                className="cursor-pointer font-[k-regular]"
              >
                <Info className="size-4 mr-1.5 text-sky-600" />
                วิธีตั้งค่าหน้าต่างพิมพ์
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleResetDefaults}
                className="cursor-pointer font-[k-regular]"
              >
                <RotateCcw className="size-3.5 mr-1.5" />
                ค่าเริ่มต้น
              </Button>
              <Button
                size="default"
                onClick={handlePrint}
                disabled={barcodes.length === 0 || invalidCodes.length > 0}
                className="cursor-pointer font-[k-medium] gap-2 px-4 shadow-sm"
              >
                <Printer className="size-4" />
                สั่งพิมพ์บาร์โค้ด ({barcodes.length} ดวง)
              </Button>
            </div>
          </div>
        </header>

        {/* Main Workspace */}
        <main className="mx-auto grid w-full max-w-[1600px] flex-1 grid-cols-1 gap-5 p-4 sm:p-6 lg:grid-cols-12">
          {/* LEFT PANEL: Controls */}
          <div className="flex flex-col gap-4 lg:col-span-5 xl:col-span-5">
            {/* 1. Printer Profile Card */}
            <Card size="sm">
              <CardHeader className="border-b">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Printer className="size-4 text-primary" />
                    <CardTitle className="font-[k-medium]">
                      เครื่องพิมพ์ & โปรไฟล์ตั้งค่า
                    </CardTitle>
                  </div>
                  <div className="flex items-center gap-1">
                    {activeProfile && !activeProfile.builtIn && (
                      <>
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={handleUpdateCurrentCustomProfile}
                          className="cursor-pointer text-xs"
                          title="บันทึกทับโปรไฟล์ปัจจุบัน"
                        >
                          <Save className="size-3.5 mr-1" />
                          อัปเดต
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          onClick={handleDeleteCustomProfile}
                          className="cursor-pointer text-destructive hover:text-destructive"
                          title="ลบโปรไฟล์นี้"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </>
                    )}
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={() => setIsSaveDialogOpen(true)}
                      className="cursor-pointer text-xs"
                    >
                      <Plus className="size-3.5 mr-1" />
                      บันทึกเครื่องพิมพ์เพิ่ม
                    </Button>
                  </div>
                </div>
                <CardDescription className="font-[k-light] text-xs">
                  เลือกโปรไฟล์ให้ตรงกับเครื่องพิมพ์ Thermal ของคุณ แล้วเลือกชื่อเครื่องจริงในหน้าต่างสั่งพิมพ์
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5">
                <Select
                  value={selectedProfileId}
                  onValueChange={handleSelectProfile}
                >
                  <SelectTrigger className="w-full cursor-pointer font-[k-regular]">
                    <SelectValue placeholder="เลือกโปรไฟล์เครื่องพิมพ์...">
                      {activeProfile?.name}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectLabel>โปรไฟล์มาตรฐาน</SelectLabel>
                      {BUILTIN_PROFILES.map((profile) => (
                        <SelectItem key={profile.id} value={profile.id}>
                          {profile.name}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                    {customProfiles.length > 0 && (
                      <>
                        <SelectSeparator />
                        <SelectGroup>
                          <SelectLabel>เครื่องพิมพ์ที่บันทึกไว้</SelectLabel>
                          {customProfiles.map((profile) => (
                            <SelectItem key={profile.id} value={profile.id}>
                              {profile.name}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </>
                    )}
                  </SelectContent>
                </Select>

                {activeProfile && (
                  <p className="text-xs text-muted-foreground font-[k-light] flex items-center gap-1.5">
                    <CheckCircle2 className="size-3.5 text-emerald-600 shrink-0" />
                    <span>{activeProfile.description}</span>
                  </p>
                )}

                <div className="rounded-lg border border-sky-200 bg-sky-50/80 p-2.5 text-xs text-sky-950 space-y-1">
                  <p className="font-[k-medium] flex items-center gap-1.5 text-sky-900">
                    <Info className="size-3.5 shrink-0 text-sky-600" />
                    {settings.autoRowHeight
                      ? "ตั้งค่าครั้งเดียวให้ฟีดตามจำนวนแถวจริง (ไม่เปลืองสติ๊กเกอร์):"
                      : "วิธีสั่งพิมพ์ออกเครื่อง LABEL เป็นแนวตั้ง (Portrait):"}
                  </p>
                  {settings.autoRowHeight ? (
                    <ul className="list-disc pl-4 space-y-0.5 font-[k-light] text-[11.5px] text-sky-900">
                      <li>
                        1) กด{" "}
                        <span className="font-mono font-semibold">
                          Ctrl + Shift + P
                        </span>{" "}
                        → เลือกเครื่อง <b>LABEL</b> → กดปุ่ม <b>Preferences</b>
                      </li>
                      <li>
                        2) เปลี่ยน <b>Paper Size</b> จาก{" "}
                        <span className="font-mono">100mm x 150mm</span> เป็น{" "}
                        <span className="font-mono font-semibold text-emerald-700">
                          {settings.paperWidth}mm x {settings.stickerHeight}mm
                        </span>{" "}
                        (และให้ Orientation เป็น <b>Portrait</b> เหมือนเดิม)
                      </li>
                      <li>
                        3) กด <b>OK → Print</b> จากนี้ใส่กี่แถว เครื่องจะฟีดออกเฉพาะจำนวนแถวที่มีแล้วหยุดทันที!
                      </li>
                    </ul>
                  ) : (
                    <ul className="list-disc pl-4 space-y-0.5 font-[k-light] text-[11.5px] text-sky-900">
                      <li>
                        1) กด{" "}
                        <span className="font-mono font-semibold">
                          Ctrl + Shift + P
                        </span>{" "}
                        → เลือกเครื่อง <b>LABEL</b>
                      </li>
                      <li>
                        2) ใน <b>Preferences</b> เช็กว่า Paper Size เป็น{" "}
                        <span className="font-mono font-semibold">
                          {settings.paperWidth}mm x {settings.paperHeight}mm
                        </span>{" "}
                        และเป็น <b>Portrait</b>
                      </li>
                    </ul>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* 2. Barcode Data Input Card */}
            <Card size="sm">
              <CardHeader className="border-b">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <FileText className="size-4 text-primary" />
                    <CardTitle className="font-[k-medium]">
                      รายการบาร์โค้ดที่ต้องการพิมพ์
                    </CardTitle>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => setRawInput(SAMPLE_INPUT)}
                      className="cursor-pointer text-xs"
                    >
                      ตัวอย่าง
                    </Button>
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => setRawInput("")}
                      disabled={!rawInput}
                      className="cursor-pointer text-xs text-muted-foreground hover:text-destructive"
                    >
                      ล้างข้อมูล
                    </Button>
                  </div>
                </div>
                <CardDescription className="font-[k-light] text-xs">
                  กรอกรหัส 1 บรรทัด ต่อ 1 บาร์โค้ด (เรียงจากซ้ายไปขวา แถวละ{" "}
                  {settings.columns} ดวง)
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <Textarea
                  value={rawInput}
                  onChange={(e) => setRawInput(e.target.value)}
                  placeholder={"0001\n0002\n0003\n0004"}
                  rows={7}
                  className="min-h-[160px] max-h-[280px] resize-y font-mono text-sm leading-relaxed"
                />

                {/* Quick Summary Pills */}
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="secondary" className="font-[k-regular] gap-1">
                    <Barcode className="size-3.5" />
                    ทั้งหมด {barcodes.length} บาร์โค้ด
                  </Badge>
                  <Badge variant="outline" className="font-[k-regular] gap-1">
                    <Grid3X3 className="size-3.5" />
                    {layoutStats.totalRows} แถว ({settings.columns} คอลัมน์)
                  </Badge>
                  <Badge variant="outline" className="font-[k-regular] gap-1">
                    <Layers className="size-3.5" />
                    {barcodes.length === 0 ? 0 : layoutStats.sheets.length} แผ่น
                    (สูงสุด {layoutStats.stickersPerSheet} ดวง/แผ่น)
                  </Badge>
                </div>

                {invalidCodes.length > 0 && (
                  <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-2.5 text-xs text-amber-900">
                    <AlertTriangle className="size-4 shrink-0 text-amber-600 mt-0.5" />
                    <div>
                      <p className="font-[k-medium]">
                        พบรหัสที่ไม่รองรับมาตรฐาน Code 128 ({invalidCodes.length}{" "}
                        รายการ)
                      </p>
                      <p className="font-[k-light] text-amber-800 mt-0.5">
                        Code 128 รองรับเฉพาะภาษาอังกฤษ ตัวเลข และสัญลักษณ์ทั่วไป:{" "}
                        <span className="font-mono font-semibold">
                          {invalidCodes.slice(0, 3).join(", ")}
                          {invalidCodes.length > 3 ? "..." : ""}
                        </span>
                      </p>
                    </div>
                  </div>
                )}

                <Separator />

                {/* Toggle Text under Barcode */}
                <div className="flex items-center justify-between rounded-lg border bg-muted/30 px-3 py-2.5">
                  <div className="space-y-0.5 pr-3">
                    <Label
                      htmlFor="toggle-barcode-text"
                      className="font-[k-medium] text-sm cursor-pointer"
                    >
                      แสดงตัวอักษร/รหัสใต้บาร์โค้ด
                    </Label>
                    <p className="text-xs text-muted-foreground font-[k-light]">
                      แสดงรหัสของแต่ละดวง เช่น{" "}
                      <span className="font-mono">{barcodes[0] || "0001"}</span>{" "}
                      ด้านล่างแท่งบาร์โค้ด
                    </p>
                  </div>
                  <Switch
                    id="toggle-barcode-text"
                    checked={settings.showText}
                    onCheckedChange={(checked) =>
                      updateSetting("showText", Boolean(checked))
                    }
                  />
                </div>
              </CardContent>
            </Card>

            {/* 3. Customization Tabs: Paper/Sticker Size & Barcode Tuning */}
            <Card size="sm">
              <CardHeader className="border-b">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="size-4 text-primary" />
                  <CardTitle className="font-[k-medium]">
                    ปรับแต่งขนาดกระดาษ สติ๊กเกอร์ และบาร์โค้ด
                  </CardTitle>
                </div>
              </CardHeader>
              <CardContent>
                <Tabs defaultValue="layout" className="w-full">
                  <TabsList className="w-full grid grid-cols-3">
                    <TabsTrigger value="layout" className="font-[k-regular] text-xs">
                      กระดาษ & ดวง
                    </TabsTrigger>
                    <TabsTrigger value="spacing" className="font-[k-regular] text-xs">
                      ระยะห่าง & ขอบ
                    </TabsTrigger>
                    <TabsTrigger value="barcode" className="font-[k-regular] text-xs">
                      แท่งบาร์โค้ด
                    </TabsTrigger>
                  </TabsList>

                  {/* Tab 1: Paper & Sticker Dimensions */}
                  <TabsContent value="layout" className="space-y-4 pt-3">
                    <div className="flex items-center justify-between rounded-lg border bg-emerald-50/60 border-emerald-200 px-3 py-2.5">
                      <div className="space-y-0.5 pr-3">
                        <Label
                          htmlFor="toggle-auto-row-height"
                          className="font-[k-medium] text-xs sm:text-sm cursor-pointer text-emerald-950"
                        >
                          ปรับความสูงตามจำนวนแถวอัตโนมัติ (ไม่เปลืองสติ๊กเกอร์)
                        </Label>
                        <p className="text-[11px] text-emerald-800 font-[k-light]">
                          {settings.autoRowHeight
                            ? `กำลังคำนวณตามแถวจริง: ${layoutStats.totalRows} แถว (สูงรวม ${layoutStats.dynamicTotalHeightMm} mm • ส่งพิมพ์แถวละ ${settings.paperWidth}×${settings.stickerHeight}mm)`
                            : `กำลังฟิกซ์ความสูงกระดาษตายตัวที่ ${settings.paperHeight} mm`}
                        </p>
                      </div>
                      <Switch
                        id="toggle-auto-row-height"
                        checked={settings.autoRowHeight}
                        onCheckedChange={(checked) =>
                          updateSetting("autoRowHeight", Boolean(checked))
                        }
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-[k-medium] text-muted-foreground">
                          ขนาดกระดาษ (แนวตั้ง • มิลลิเมตร)
                        </span>
                        <Badge variant="outline" className="text-[10px] font-mono">
                          {settings.paperWidth} ×{" "}
                          {settings.autoRowHeight
                            ? `${layoutStats.dynamicTotalHeightMm} mm (Auto ${layoutStats.totalRows} แถว)`
                            : `${settings.paperHeight} mm`}
                        </Badge>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <Label className="text-xs font-[k-regular]">
                            ความกว้างกระดาษ (mm)
                          </Label>
                          <Input
                            type="number"
                            step="0.5"
                            min={20}
                            max={300}
                            value={settings.paperWidth}
                            onChange={(e) =>
                              updateNumericSetting("paperWidth", e.target.value, {
                                min: 20,
                                max: 300,
                              })
                            }
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs font-[k-regular]">
                            {settings.autoRowHeight
                              ? "ความสูงรวมตามแถว (คำนวณอัตโนมัติ)"
                              : "ความสูงกระดาษ (mm)"}
                          </Label>
                          <Input
                            type="number"
                            step="0.5"
                            min={20}
                            max={500}
                            disabled={settings.autoRowHeight}
                            value={
                              settings.autoRowHeight
                                ? layoutStats.dynamicTotalHeightMm
                                : settings.paperHeight
                            }
                            onChange={(e) =>
                              updateNumericSetting("paperHeight", e.target.value, {
                                min: 20,
                                max: 500,
                              })
                            }
                          />
                        </div>
                      </div>
                    </div>

                    <Separator />

                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-[k-medium] text-muted-foreground">
                          ขนาดดวงสติ๊กเกอร์ & จำนวนคอลัมน์
                        </span>
                        <Badge variant="outline" className="text-[10px] font-mono">
                          {settings.stickerWidth} × {settings.stickerHeight} mm •{" "}
                          {settings.columns} col
                        </Badge>
                      </div>
                      <div className="grid grid-cols-3 gap-2.5">
                        <div className="space-y-1.5">
                          <Label className="text-xs font-[k-regular]">
                            กว้าง (mm)
                          </Label>
                          <Input
                            type="number"
                            step="0.5"
                            min={10}
                            max={200}
                            value={settings.stickerWidth}
                            onChange={(e) =>
                              updateNumericSetting(
                                "stickerWidth",
                                e.target.value,
                                { min: 10, max: 200 }
                              )
                            }
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs font-[k-regular]">
                            สูง (mm)
                          </Label>
                          <Input
                            type="number"
                            step="0.5"
                            min={10}
                            max={200}
                            value={settings.stickerHeight}
                            onChange={(e) =>
                              updateNumericSetting(
                                "stickerHeight",
                                e.target.value,
                                { min: 10, max: 200 }
                              )
                            }
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs font-[k-regular]">
                            จำนวนคอลัมน์
                          </Label>
                          <Input
                            type="number"
                            step="1"
                            min={1}
                            max={10}
                            value={settings.columns}
                            onChange={(e) =>
                              updateNumericSetting("columns", e.target.value, {
                                min: 1,
                                max: 10,
                                allowFloat: false,
                              })
                            }
                          />
                        </div>
                      </div>
                    </div>

                    {(layoutStats.widthOverflow || layoutStats.heightOverflow) && (
                      <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-2.5 text-xs text-amber-900">
                        <AlertTriangle className="size-4 shrink-0 text-amber-600 mt-0.5" />
                        <div>
                          {layoutStats.widthOverflow && (
                            <p>
                              ความกว้างรวมแนวนอน ({layoutStats.usedWidthMm} mm)
                              เกินความกว้างกระดาษ ({settings.paperWidth} mm)
                            </p>
                          )}
                          {layoutStats.heightOverflow && (
                            <p>
                              ความสูงสติ๊กเกอร์รวมขอบบนเกินความสูงกระดาษ (
                              {settings.paperHeight} mm)
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </TabsContent>

                  {/* Tab 2: Margins, Gaps & Printer Calibration Offsets */}
                  <TabsContent value="spacing" className="space-y-4 pt-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-[k-medium] text-muted-foreground">
                        ขอบกระดาษ & ช่องไฟระหว่างดวง (mm)
                      </span>
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={handleAutoCenterHorizontal}
                        className="cursor-pointer text-xs"
                      >
                        จัดกึ่งกลางแนวนอนอัตโนมัติ
                      </Button>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label className="text-xs font-[k-regular]">
                          ขอบซ้าย Margin Left (mm)
                        </Label>
                        <Input
                          type="number"
                          step="0.5"
                          min={0}
                          max={100}
                          value={settings.marginLeft}
                          onChange={(e) =>
                            updateNumericSetting("marginLeft", e.target.value, {
                              min: 0,
                              max: 100,
                            })
                          }
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs font-[k-regular]">
                          ขอบบน Margin Top (mm)
                        </Label>
                        <Input
                          type="number"
                          step="0.5"
                          min={0}
                          max={100}
                          value={settings.marginTop}
                          onChange={(e) =>
                            updateNumericSetting("marginTop", e.target.value, {
                              min: 0,
                              max: 100,
                            })
                          }
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs font-[k-regular]">
                          ระยะห่างคอลัมน์ Gap X (mm)
                        </Label>
                        <Input
                          type="number"
                          step="0.5"
                          min={0}
                          max={50}
                          value={settings.gapX}
                          onChange={(e) =>
                            updateNumericSetting("gapX", e.target.value, {
                              min: 0,
                              max: 50,
                            })
                          }
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs font-[k-regular]">
                          ระยะห่างแถว Gap Y (mm)
                        </Label>
                        <Input
                          type="number"
                          step="0.5"
                          min={0}
                          max={50}
                          value={settings.gapY}
                          onChange={(e) =>
                            updateNumericSetting("gapY", e.target.value, {
                              min: 0,
                              max: 50,
                            })
                          }
                        />
                      </div>
                    </div>

                    <Separator />

                    <div>
                      <span className="block text-xs font-[k-medium] text-muted-foreground mb-1">
                        ชดเชยตำแหน่งหัวพิมพ์ (Calibration Offset)
                      </span>
                      <p className="text-[11px] text-muted-foreground font-[k-light] mb-2.5">
                        ใช้ขยับตำแหน่งพิมพ์กรณีกระดาษจริงเลื่อนซ้าย-ขวา หรือขึ้น-ลง
                        (ใส่ค่าติดลบได้)
                      </p>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <Label className="text-xs font-[k-regular]">
                            ขยับแนวนอน Offset X (mm)
                          </Label>
                          <Input
                            type="number"
                            step="0.5"
                            min={-20}
                            max={20}
                            value={settings.offsetX}
                            onChange={(e) =>
                              updateNumericSetting("offsetX", e.target.value, {
                                min: -20,
                                max: 20,
                              })
                            }
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs font-[k-regular]">
                            ขยับแนวตั้ง Offset Y (mm)
                          </Label>
                          <Input
                            type="number"
                            step="0.5"
                            min={-20}
                            max={20}
                            value={settings.offsetY}
                            onChange={(e) =>
                              updateNumericSetting("offsetY", e.target.value, {
                                min: -20,
                                max: 20,
                              })
                            }
                          />
                        </div>
                      </div>
                    </div>
                  </TabsContent>

                  {/* Tab 3: Barcode Appearance */}
                  <TabsContent value="barcode" className="space-y-4 pt-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label className="text-xs font-[k-regular]">
                          ความสูงแท่งบาร์โค้ด (mm)
                        </Label>
                        <Input
                          type="number"
                          step="0.5"
                          min={4}
                          max={50}
                          value={settings.barHeight}
                          onChange={(e) =>
                            updateNumericSetting("barHeight", e.target.value, {
                              min: 4,
                              max: 50,
                            })
                          }
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs font-[k-regular]">
                          ความหนาเส้นบาร์โค้ด (Module)
                        </Label>
                        <Input
                          type="number"
                          step="0.1"
                          min={0.8}
                          max={4}
                          value={settings.barWidth}
                          onChange={(e) =>
                            updateNumericSetting("barWidth", e.target.value, {
                              min: 0.8,
                              max: 4,
                            })
                          }
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs font-[k-regular]">
                          ขนาดตัวอักษรใต้บาร์โค้ด (pt)
                        </Label>
                        <Input
                          type="number"
                          step="0.5"
                          min={6}
                          max={24}
                          disabled={!settings.showText}
                          value={settings.fontSize}
                          onChange={(e) =>
                            updateNumericSetting("fontSize", e.target.value, {
                              min: 6,
                              max: 24,
                            })
                          }
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs font-[k-regular]">
                          ขอบขาวซ้าย-ขวาในดวง (mm)
                        </Label>
                        <Input
                          type="number"
                          step="0.5"
                          min={0.5}
                          max={10}
                          value={settings.paddingX}
                          onChange={(e) =>
                            updateNumericSetting("paddingX", e.target.value, {
                              min: 0.5,
                              max: 10,
                            })
                          }
                        />
                      </div>
                    </div>
                    <p className="text-[11px] text-muted-foreground font-[k-light]">
                      คำแนะนำ: ควรเว้นขอบขาวซ้าย-ขวา (Quiet Zone) อย่างน้อย 1.5 mm
                      เพื่อให้หัวอ่านบาร์โค้ดสแกนติดง่ายและรวดเร็ว
                    </p>
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>
          </div>

          {/* RIGHT PANEL: Live Sheet Preview */}
          <div className="flex flex-col lg:col-span-7 xl:col-span-7">
            <Card size="sm" className="flex h-full flex-col">
              <CardHeader className="border-b">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Eye className="size-4 text-primary" />
                    <div>
                      <CardTitle className="font-[k-medium]">
                        ตัวอย่างก่อนพิมพ์ (Live Preview)
                      </CardTitle>
                      <CardDescription className="font-[k-light] text-xs">
                        {settings.autoRowHeight
                          ? `ปรับความสูงตามจำนวนแถวอัตโนมัติ • ${layoutStats.totalRows} แถว (${settings.paperWidth}×${layoutStats.dynamicTotalHeightMm} mm)`
                          : `สัดส่วนจำลองจริง • กระดาษ ${settings.paperWidth}×${settings.paperHeight} mm (แนวตั้ง)`}
                      </CardDescription>
                    </div>
                  </div>

                  {/* Preview Toolbar */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowGuides((v) => !v)}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs transition-colors cursor-pointer",
                        showGuides
                          ? "border-sky-300 bg-sky-50 text-sky-800"
                          : "border-input bg-background text-muted-foreground hover:text-foreground"
                      )}
                    >
                      <Settings2 className="size-3.5" />
                      เส้นขอบดวง (เฉพาะพรีวิว)
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowEmptySlots((v) => !v)}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs transition-colors cursor-pointer",
                        showEmptySlots
                          ? "border-slate-400 bg-slate-100 text-slate-900"
                          : "border-input bg-background text-muted-foreground hover:text-foreground"
                      )}
                    >
                      <Grid3X3 className="size-3.5" />
                      ช่องว่างทั้งแผ่น
                    </button>

                    <div className="flex items-center rounded-md border bg-background">
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        onClick={() =>
                          setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))
                        }
                        title="ซูมออก"
                        className="cursor-pointer"
                      >
                        <ZoomOut className="size-3.5" />
                      </Button>
                      <span className="min-w-[46px] text-center font-mono text-xs">
                        {Math.round(zoom * 100)}%
                      </span>
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        onClick={() =>
                          setZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))
                        }
                        title="ซูมเข้า"
                        className="cursor-pointer"
                      >
                        <ZoomIn className="size-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => setZoom(1)}
                        title="ขนาด 100%"
                        className="cursor-pointer"
                      >
                        <Maximize2 className="size-3" />
                      </Button>
                    </div>
                  </div>
                </div>
              </CardHeader>

              {/* Scrollable Sheet Canvas */}
              <CardContent className="flex-1 overflow-auto bg-slate-200/65 p-6 sm:p-8 min-h-[620px]">
                {barcodes.length === 0 ? (
                  <div className="flex h-full min-h-[480px] flex-col items-center justify-center text-center text-muted-foreground">
                    <Barcode className="size-12 stroke-1 mb-3 opacity-40" />
                    <p className="font-[k-medium] text-sm text-foreground/80">
                      ยังไม่มีข้อมูลบาร์โค้ด
                    </p>
                    <p className="text-xs font-[k-light] mt-1 max-w-xs">
                      พิมพ์รหัสบาร์โค้ดทางฝั่งซ้าย (บรรทัดละ 1 รหัส) เพื่อดูตัวอย่างการจัดวางบนสติ๊กเกอร์
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-5">
                    {layoutStats.rowsPerSheet === 1 ? (
                      /* Continuous Roll Strip Preview when 1 row = 1 sensor page (e.g. 100x25mm) */
                      <div className="flex flex-col items-center gap-2">
                        <div className="flex items-center gap-2 text-xs text-slate-600">
                          <span className="font-[k-medium]">
                            ความสูงตามจำนวนแถวจริง ({layoutStats.sheets.length} แถว • รวม{" "}
                            {settings.paperWidth}×{layoutStats.dynamicTotalHeightMm} mm)
                          </span>
                          <span>•</span>
                          <span className="font-mono">
                            ฟีดแถวละ {settings.paperWidth}×{settings.stickerHeight} mm
                          </span>
                        </div>

                        <div
                          style={{
                            transform: `scale(${zoom})`,
                            transformOrigin: "top center",
                            marginBottom: `calc((${layoutStats.sheets.length * settings.stickerHeight}mm + ${(layoutStats.sheets.length - 1) * 2 + 6}mm) * ${Math.max(0, zoom - 1)})`,
                          }}
                          className="rounded-sm bg-slate-300/90 px-[1.5mm] py-[2mm] shadow-xl ring-1 ring-slate-400/60 flex flex-col gap-[2mm]"
                        >
                          {layoutStats.sheets.map((sheetCodes, sheetIndex) => (
                            <ThermalSheet
                              key={`preview-roll-row-${sheetIndex}`}
                              codes={sheetCodes}
                              settings={settings}
                              showGuide={showGuides}
                              showEmptySlots={showEmptySlots}
                              isRollStripPreview={true}
                              maxSlotsPerSheet={layoutStats.stickersPerSheet}
                              isPrintMode={false}
                            />
                          ))}
                        </div>
                      </div>
                    ) : (
                      layoutStats.sheets.map((sheetCodes, sheetIndex) => (
                        <div
                          key={`preview-sheet-${sheetIndex}`}
                          className="flex flex-col items-center gap-2"
                        >
                          {/* Sheet Header Label */}
                          <div className="flex items-center gap-2 text-xs text-slate-600">
                            <span className="font-[k-medium]">
                              แผ่นที่ {sheetIndex + 1} / {layoutStats.sheets.length}
                            </span>
                            <span>•</span>
                            <span className="font-mono">
                              {settings.paperWidth}×{settings.paperHeight} mm
                            </span>
                            <span>•</span>
                            <span>
                              {sheetCodes.length} ดวง (
                              {Math.ceil(sheetCodes.length / settings.columns)} แถว)
                            </span>
                          </div>

                          {/* Scaled Wrapper matching transformed bounding box */}
                          <div
                            style={{
                              width: `calc(${settings.paperWidth}mm * ${zoom})`,
                              height: `calc(${settings.paperHeight}mm * ${zoom})`,
                            }}
                            className="relative flex items-start justify-start"
                          >
                            <div
                              style={{
                                transform: `scale(${zoom})`,
                                transformOrigin: "top left",
                              }}
                            >
                              <ThermalSheet
                                codes={sheetCodes}
                                settings={settings}
                                showGuide={showGuides}
                                showEmptySlots={showEmptySlots}
                                maxSlotsPerSheet={layoutStats.stickersPerSheet}
                                isPrintMode={false}
                              />
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </main>
      </div>

      {/* ==================== PRINT-ONLY OUTPUT (1:1 Physical mm) ==================== */}
      <div id="thermal-print-root" className="hidden print:block">
        {barcodes.length > 0 &&
          invalidCodes.length === 0 &&
          layoutStats.sheets.map((sheetCodes, idx) => (
            <ThermalSheet
              key={`print-sheet-${idx}`}
              codes={sheetCodes}
              settings={settings}
              showGuide={false}
              showEmptySlots={false}
              maxSlotsPerSheet={layoutStats.stickersPerSheet}
              isPrintMode={true}
            />
          ))}
      </div>

      {/* ==================== DIALOG: SAVE PRINTER PROFILE ==================== */}
      <Dialog open={isSaveDialogOpen} onOpenChange={setIsSaveDialogOpen}>
        <DialogContent className="font-[k-regular] sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-[k-medium]">
              บันทึกโปรไฟล์เครื่องพิมพ์
            </DialogTitle>
            <DialogDescription className="font-[k-light]">
              บันทึกขนาดกระดาษ ({settings.paperWidth}×{settings.paperHeight}mm),
              สติ๊กเกอร์ ({settings.stickerWidth}×{settings.stickerHeight}mm •{" "}
              {settings.columns} คอลัมน์) และระยะขอบไว้ใช้งานครั้งถัดไป
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Label htmlFor="profile-name" className="font-[k-medium] text-xs">
              ชื่อเครื่องพิมพ์ / โปรไฟล์
            </Label>
            <Input
              id="profile-name"
              placeholder="เช่น Xprinter XP-420B โต๊ะงานเทคนิค"
              value={newProfileName}
              onChange={(e) => setNewProfileName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleSaveNewProfile()
              }}
              autoFocus
            />
          </div>
          <DialogFooter showCloseButton>
            <Button
              onClick={handleSaveNewProfile}
              className="cursor-pointer font-[k-medium]"
            >
              <Save className="size-4 mr-1.5" />
              บันทึกโปรไฟล์
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ==================== DIALOG: PRINT GUIDE ==================== */}
      <Dialog open={isPrintHelpOpen} onOpenChange={setIsPrintHelpOpen}>
        <DialogContent className="font-[k-regular] sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-[k-medium]">
              การตั้งค่าในหน้าต่างสั่งพิมพ์ (Thermal Printer)
            </DialogTitle>
            <DialogDescription className="font-[k-light]">
              เพื่อให้สติ๊กเกอร์ขนาด {settings.stickerWidth}×
              {settings.stickerHeight}mm ออกตรงดวงพอดี แนะนำให้ตรวจเช็ก 4 จุดนี้ในหน้าต่าง Print ของเบราว์เซอร์:
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2.5 text-xs leading-relaxed">
            <div className="rounded-lg border border-sky-300 bg-sky-50 p-2.5 text-sky-950">
              <p className="font-[k-medium]">เคล็ดลับ: หากหน้าเว็บเห็นแค่ Save as PDF</p>
              <p className="font-[k-light] text-sky-900">
                ในช่อง Destination สามารถคลิก <b>See more... (ดูเพิ่มเติม...)</b> เพื่อเลือกเครื่อง <b>LABEL</b> ได้ หรือกดเซฟเป็น PDF แล้วเปิดพิมพ์ใน Edge ตาม 3 ข้อด้านล่างได้เลยครับ
              </p>
            </div>
            <div className="rounded-lg border bg-muted/40 p-2.5">
              <p className="font-[k-medium]">1. Printer & Layout (จุดสำคัญที่สุด)</p>
              <p className="text-muted-foreground font-[k-light]">
                เลือกเครื่องพิมพ์ <span className="font-mono font-semibold">LABEL</span> และช่อง <b>Layout</b> ต้องคลิกเปลี่ยนเป็น{" "}
                <span className="font-mono font-semibold text-emerald-700">Portrait (แนวตั้ง)</span> เสมอ (ตอนเปิด PDF ขนาด 100×25mm โปรแกรมจะติ๊ก Landscape มาให้ ต้องกดสลับเป็น Portrait)
              </p>
            </div>
            <div className="rounded-lg border bg-muted/40 p-2.5">
              <p className="font-[k-medium]">2. More settings → Paper size (ขนาดกระดาษ)</p>
              <p className="text-muted-foreground font-[k-light]">
                เลือก <span className="font-mono font-semibold">{settings.paperWidth}mm x {settings.paperHeight}mm</span>{" "}
                ให้ตรงกับที่ตั้งไว้ในหน้าเว็บ (เช่น <span className="font-mono">100mm x 25mm</span> สำหรับพิมพ์ทีละแถวไม่เปลืองสติ๊กเกอร์)
              </p>
            </div>
            <div className="rounded-lg border bg-muted/40 p-2.5">
              <p className="font-[k-medium]">3. More settings → Scale (สเกล)</p>
              <p className="text-muted-foreground font-[k-light]">
                เลือก <span className="font-mono font-semibold">Actual size (ขนาดจริง)</span> หรือ{" "}
                <span className="font-mono font-semibold">100%</span> (ห้ามใช้ Fit to printable area)
              </p>
            </div>
          </div>
          <DialogFooter showCloseButton />
        </DialogContent>
      </Dialog>
    </>
  )
}
