"use client"

import * as React from "react"
import { createPortal } from "react-dom"
import { ModalCloseButton } from "@/components/atoms/modal-close-button"
import { SquircleCard } from "@/components/atoms/squircle-card"
import { PillChip } from "@/components/atoms/pill-chip"
import { haptics } from "@/lib/haptics"
import { Shield, FileText, HelpCircle } from "lucide-react"

export type LegalDocType = "privacy" | "terms" | "dmca"

export interface LegalReaderModalProps {
  isOpen: boolean
  initialDoc?: LegalDocType
  onClose: () => void
}

const LEGAL_DOCS: Record<
  LegalDocType,
  {
    title: string
    icon: typeof Shield
    updatedYear: number
    content: React.ReactNode
  }
> = {
  privacy: {
    title: "Privacy Policy",
    icon: Shield,
    updatedYear: 2026,
    content: (
      <div className="space-y-4 text-xs sm:text-sm text-white/70 leading-relaxed">
        <div>
          <h3 className="text-white font-bold text-sm sm:text-base mb-1">1. Information We Collect</h3>
          <p>
            HPRIME collects only the minimal information required to provide the service: your email address at sign-up and anonymous client telemetry (playback sessions, error reporting). We do not sell your personal data.
          </p>
        </div>
        <div>
          <h3 className="text-white font-bold text-sm sm:text-base mb-1">2. How We Use Your Information</h3>
          <p>
            We use collected data to operate the platform, resume watch progress, sync watchlists across your devices, and analyze aggregate streaming performance. We never perform advertising profiling.
          </p>
        </div>
        <div>
          <h3 className="text-white font-bold text-sm sm:text-base mb-1">3. Data Storage & Security</h3>
          <p>
            Authentication and user preferences are encrypted in transit via TLS 1.3 and at rest with AES-256 on secure cloud infrastructure.
          </p>
        </div>
        <div>
          <h3 className="text-white font-bold text-sm sm:text-base mb-1">4. Third-Party Processors</h3>
          <p>
            We utilize Cloudflare for Edge routing and Supabase for authentication and session management. Each processor adheres to applicable global data protection standards.
          </p>
        </div>
        <div>
          <h3 className="text-white font-bold text-sm sm:text-base mb-1">5. Your Privacy Rights</h3>
          <p>
            You may request an export or complete deletion of your account and associated watch history at any time from Settings or by contacting support.
          </p>
        </div>
        <div>
          <h3 className="text-white font-bold text-sm sm:text-base mb-1">6. Contact</h3>
          <p>
            Privacy inquiries can be addressed to{" "}
            <span className="text-red-400 font-semibold underline">privacy@hprime.xyz</span>.
          </p>
        </div>
      </div>
    ),
  },
  terms: {
    title: "Terms of Service",
    icon: FileText,
    updatedYear: 2026,
    content: (
      <div className="space-y-4 text-xs sm:text-sm text-white/70 leading-relaxed">
        <div>
          <h3 className="text-white font-bold text-sm sm:text-base mb-1">1. Acceptance of Terms</h3>
          <p>
            By accessing or using the HPRIME application or web interface ("the Service"), you agree to be bound by these Terms of Service. If you do not agree, please discontinue using the Service.
          </p>
        </div>
        <div>
          <h3 className="text-white font-bold text-sm sm:text-base mb-1">2. Nature of Service</h3>
          <p>
            HPRIME is a personal media discovery and metadata aggregation interface. Content metadata is indexed from public API repositories. HPRIME does not host, upload, or store unauthorized media files on its servers.
          </p>
        </div>
        <div>
          <h3 className="text-white font-bold text-sm sm:text-base mb-1">3. User Accounts</h3>
          <p>
            You are responsible for maintaining the confidentiality of your login credentials. Account access is intended for personal, non-commercial use.
          </p>
        </div>
        <div>
          <h3 className="text-white font-bold text-sm sm:text-base mb-1">4. Acceptable Conduct</h3>
          <p>
            You agree not to bypass security protections, reverse-engineer proprietary backend routing APIs, perform automated scraping attacks, or overload infrastructure.
          </p>
        </div>
        <div>
          <h3 className="text-white font-bold text-sm sm:text-base mb-1">5. Intellectual Property</h3>
          <p>
            The HPRIME brand, interface layout, and custom software are protected by copyright. Third-party titles, posters, and trademarks belong to their respective owners.
          </p>
        </div>
        <div>
          <h3 className="text-white font-bold text-sm sm:text-base mb-1">6. Contact</h3>
          <p>
            Legal inquiries:{" "}
            <span className="text-red-400 font-semibold underline">legal@hprime.xyz</span>.
          </p>
        </div>
      </div>
    ),
  },
  dmca: {
    title: "DMCA Copyright Policy",
    icon: HelpCircle,
    updatedYear: 2026,
    content: (
      <div className="space-y-4 text-xs sm:text-sm text-white/70 leading-relaxed">
        <div>
          <h3 className="text-white font-bold text-sm sm:text-base mb-1">Overview</h3>
          <p>
            HPRIME respects intellectual property rights and adheres to the Digital Millennium Copyright Act (DMCA). HPRIME is an index and metadata discovery layer — we do not host, store, or transmit copyrighted audiovisual files.
          </p>
        </div>
        <div>
          <h3 className="text-white font-bold text-sm sm:text-base mb-1">Filing a Takedown Notice</h3>
          <p>
            If you represent a copyright holder and believe indexed metadata infringes your rights, please provide a written notice containing:
          </p>
          <ul className="list-disc pl-5 mt-2 space-y-1 text-white/60">
            <li>Identification of the copyrighted work claimed to have been infringed.</li>
            <li>Specific URL or metadata identifier on the Service to be removed.</li>
            <li>Your contact information (name, address, telephone, and email).</li>
            <li>A statement of good-faith belief that the disputed use is unauthorized.</li>
            <li>A statement under penalty of perjury of your authority to act.</li>
          </ul>
        </div>
        <div>
          <h3 className="text-white font-bold text-sm sm:text-base mb-1">Designated DMCA Agent</h3>
          <p>
            Send takedown notices directly to:{" "}
            <span className="text-red-400 font-semibold underline">dmca@hprime.xyz</span>. Valid notices are processed promptly within 24–48 hours.
          </p>
        </div>
      </div>
    ),
  },
}

export function LegalReaderModal({
  isOpen,
  initialDoc = "privacy",
  onClose,
}: LegalReaderModalProps) {
  const [activeTab, setActiveTab] = React.useState<LegalDocType>(initialDoc)

  React.useEffect(() => {
    if (initialDoc) setActiveTab(initialDoc)
  }, [initialDoc, isOpen])

  React.useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation()
        onClose()
      }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [isOpen, onClose])

  if (!isOpen) return null
  if (typeof document === "undefined") return null

  const handleBackdropClick = (e: React.MouseEvent | React.TouchEvent) => {
    if (e.target === e.currentTarget) {
      e.stopPropagation()
      haptics.soft()
      onClose()
    }
  }

  const currentDoc = LEGAL_DOCS[activeTab]
  const Icon = currentDoc.icon

  return createPortal(
    <div
      className="fixed inset-0 z-[99999] flex items-center justify-center p-4 sm:p-6 bg-black/50 backdrop-blur-md pointer-events-auto select-none animate-in fade-in duration-200"
      onClick={handleBackdropClick}
      onTouchStart={handleBackdropClick}
      role="dialog"
      aria-label={currentDoc.title}
    >
      {/* Floating Obsidian Reader Surface */}
      <SquircleCard
        variant="elevated"
        radius="xl"
        className="relative w-full max-w-lg max-h-[82vh] bg-[#141418]/95 border-white/[0.12] shadow-2xl shadow-black/90 p-5 sm:p-7 flex flex-col animate-in zoom-in-95 duration-200"
      >
        <div className="flex items-center justify-between pb-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-white/[0.08] flex items-center justify-center text-white/80">
              <Icon className="w-4 h-4" />
            </div>
            <div className="flex flex-col">
              <h2 className="text-base sm:text-lg font-bold text-white tracking-tight leading-tight">
                {currentDoc.title}
              </h2>
              <span className="text-[10px] font-mono text-white/40 uppercase tracking-wider">
                Updated {currentDoc.updatedYear}
              </span>
            </div>
          </div>

          <ModalCloseButton onClose={onClose} size="sm" label="Close document" />
        </div>

        {/* Tab Switcher Pills */}
        <div className="flex items-center gap-2 my-3 shrink-0">
          {(["privacy", "terms", "dmca"] as LegalDocType[]).map((tab) => {
            const isActive = activeTab === tab
            const label =
              tab === "privacy"
                ? "Privacy"
                : tab === "terms"
                ? "Terms"
                : "DMCA"

            return (
              <PillChip
                key={tab}
                size="sm"
                variant="glass"
                isActive={isActive}
                onClick={() => setActiveTab(tab)}
              >
                {label}
              </PillChip>
            )
          })}
        </div>

        {/* Document Body (Scrollable) */}
        <div className="flex-1 overflow-y-auto pr-1 mt-1 space-y-4 scrollbar-none [touch-action:pan-y] [-webkit-overflow-scrolling:touch]">
          {currentDoc.content}
        </div>
      </SquircleCard>
    </div>,
    document.body
  )
}
