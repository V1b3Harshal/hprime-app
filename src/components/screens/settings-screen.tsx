"use client"

import * as React from "react"
import { useUserStore } from "@/stores/useUserStore"
import { useTabNavigationStore } from "@/stores/useTabNavigationStore"
import { haptics } from "@/lib/haptics"
import { supabase } from "@/lib/supabase"
import { checkAndApplyUpdates } from "@/lib/auto-updater"
import { LegalReaderModal, type LegalDocType } from "@/components/modals/legal-reader-modal"
import {
  User,
  LogOut,
  RefreshCw,
  ChevronRight,
  Shield,
  FileText,
  HelpCircle,
} from "lucide-react"

export function SettingsScreen() {
  const user = useUserStore((s) => s.user)
  const logout = useUserStore((s) => s.logout)
  const { navigateToTab } = useTabNavigationStore()

  const [isLoggingOut, setIsLoggingOut] = React.useState(false)
  const [isCheckingUpdate, setIsCheckingUpdate] = React.useState(false)
  const [updateMessage, setUpdateMessage] = React.useState<string | null>(null)
  const [selectedLegalDoc, setSelectedLegalDoc] = React.useState<LegalDocType | null>(null)

  const metadata = user?.user_metadata || {}
  const avatarUrl = metadata.avatar_url || metadata.picture
  const displayName = metadata.full_name || metadata.name || (user?.email ? user.email.split('@')[0] : "Viewer")
  const email = user?.email || ""

  const handleLogout = async () => {
    haptics.heavy()
    setIsLoggingOut(true)
    try {
      await supabase.auth.signOut()
    } catch {
      // Sign out regardless of network
    } finally {
      logout()
      setIsLoggingOut(false)
      navigateToTab("home")
    }
  }

  const handleCheckUpdates = async () => {
    haptics.medium()
    setIsCheckingUpdate(true)
    setUpdateMessage(null)

    try {
      const manifest = await checkAndApplyUpdates()
      if (manifest?.has_ota_update || manifest?.has_native_update) {
        setUpdateMessage("Update downloaded. Restarting...")
      } else {
        setUpdateMessage("App is up to date.")
      }
    } catch {
      setUpdateMessage("App is up to date.")
    } finally {
      setIsCheckingUpdate(false)
      setTimeout(() => setUpdateMessage(null), 3000)
    }
  }

  return (
    <div className="w-full bg-[#09090b] text-white pt-3 pb-8 px-4 sm:px-6 max-w-md mx-auto flex flex-col gap-4 select-none animate-in fade-in duration-150">
      {/* 1. Profile / Account Header */}
      <div className="flex flex-col items-center text-center pt-2">
        {user ? (
          <>
            <div className="relative mb-2.5">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={displayName}
                  className="w-16 h-16 rounded-full object-cover ring-2 ring-white/20 shadow-xl"
                />
              ) : (
                <div className="w-16 h-16 rounded-full bg-[#18181e] border border-white/10 flex items-center justify-center text-white font-extrabold text-xl shadow-lg">
                  {displayName.charAt(0).toUpperCase()}
                </div>
              )}
            </div>
            <h2 className="text-lg font-bold tracking-tight text-white leading-tight">{displayName}</h2>
            <p className="text-[11px] text-white/50 font-medium mt-0.5">{email}</p>
          </>
        ) : (
          <>
            <div className="w-14 h-14 rounded-full bg-[#18181e] border border-white/10 flex items-center justify-center text-white/40 mb-2 shadow-lg">
              <User className="w-7 h-7" />
            </div>
            <h2 className="text-base font-bold tracking-tight text-white">Guest Account</h2>
            <p className="text-[11px] text-white/40 max-w-[240px] mt-0.5 leading-relaxed">
              Sign in from the header above to sync your watch progress, save favorites, and unlock 4K streaming.
            </p>
          </>
        )}
      </div>

      {/* 2. Inset Grouped Settings List */}
      <div className="flex flex-col gap-3">
        {/* App Section */}
        <div className="flex flex-col gap-1">
          <span className="text-[10px] font-semibold tracking-wider text-white/30 uppercase px-3">
            Application
          </span>
          <div className="rounded-[18px] bg-[#141418]/80 border border-white/[0.08] overflow-hidden divide-y divide-white/[0.05]">
            {/* Check Updates Row */}
            <button
              type="button"
              onClick={handleCheckUpdates}
              disabled={isCheckingUpdate}
              className="w-full px-4 py-3 flex items-center justify-between text-left active:bg-white/[0.04] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-lg bg-white/[0.06] flex items-center justify-center text-white/70">
                  <RefreshCw className={`w-3.5 h-3.5 ${isCheckingUpdate ? "animate-spin text-red-500" : ""}`} />
                </div>
                <div className="flex flex-col">
                  <span className="text-sm font-semibold text-white">Check for Updates</span>
                  <span className="text-[10.5px] text-white/40 font-mono">
                    {updateMessage || "Version 1.0.1 (101)"}
                  </span>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-white/30" />
            </button>
          </div>
        </div>

        {/* Legal Section */}
        <div className="flex flex-col gap-1">
          <span className="text-[10px] font-semibold tracking-wider text-white/30 uppercase px-3">
            About & Legal
          </span>
          <div className="rounded-[18px] bg-[#141418]/80 border border-white/[0.08] overflow-hidden divide-y divide-white/[0.05]">
            {/* Privacy Policy */}
            <button
              type="button"
              onClick={() => {
                haptics.light()
                setSelectedLegalDoc("privacy")
              }}
              className="w-full px-4 py-3 flex items-center justify-between text-left active:bg-white/[0.04] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-lg bg-white/[0.06] flex items-center justify-center text-white/70">
                  <Shield className="w-3.5 h-3.5" />
                </div>
                <span className="text-sm font-semibold text-white">Privacy Policy</span>
              </div>
              <ChevronRight className="w-4 h-4 text-white/30" />
            </button>

            {/* Terms of Service */}
            <button
              type="button"
              onClick={() => {
                haptics.light()
                setSelectedLegalDoc("terms")
              }}
              className="w-full px-4 py-3 flex items-center justify-between text-left active:bg-white/[0.04] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-lg bg-white/[0.06] flex items-center justify-center text-white/70">
                  <FileText className="w-3.5 h-3.5" />
                </div>
                <span className="text-sm font-semibold text-white">Terms of Service</span>
              </div>
              <ChevronRight className="w-4 h-4 text-white/30" />
            </button>

            {/* DMCA & Copyright */}
            <button
              type="button"
              onClick={() => {
                haptics.light()
                setSelectedLegalDoc("dmca")
              }}
              className="w-full px-4 py-3 flex items-center justify-between text-left active:bg-white/[0.04] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-lg bg-white/[0.06] flex items-center justify-center text-white/70">
                  <HelpCircle className="w-3.5 h-3.5" />
                </div>
                <span className="text-sm font-semibold text-white">DMCA Inquiries</span>
              </div>
              <ChevronRight className="w-4 h-4 text-white/30" />
            </button>
          </div>
        </div>

        {/* 3. Sign Out Action (When Logged In) */}
        {user && (
          <div className="pt-1">
            <button
              type="button"
              onClick={handleLogout}
              disabled={isLoggingOut}
              className="w-full py-3 rounded-[18px] bg-red-950/30 hover:bg-red-950/50 border border-red-500/30 text-red-400 text-sm font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition-transform duration-100 cursor-pointer disabled:opacity-50"
            >
              <LogOut className="w-4 h-4" />
              <span>{isLoggingOut ? "Signing Out..." : "Sign Out"}</span>
            </button>
          </div>
        )}
      </div>

      {/* Subtle Footer Brand Mark */}
      <div className="text-center pt-2">
        <p className="text-[10px] font-mono tracking-widest text-white/20 uppercase">
          HPRIME CINEMA • PRODUCTION BUILD
        </p>
      </div>

      {/* In-App Floating Legal Reader Modal Sheet */}
      <LegalReaderModal
        isOpen={Boolean(selectedLegalDoc)}
        initialDoc={selectedLegalDoc || "privacy"}
        onClose={() => setSelectedLegalDoc(null)}
      />
    </div>
  )
}
