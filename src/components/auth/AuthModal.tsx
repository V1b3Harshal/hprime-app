"use client"

import { useState, useEffect } from 'react'
import { X, Loader2, CheckCircle2, ShieldCheck, Sparkles } from 'lucide-react'
import { Link } from '@tanstack/react-router'
import { supabase } from '@/lib/supabase'
import { signInWithGoogle } from '@/lib/auth-helper'
import { useAuthModalStore } from '@/stores/useAuthModalStore'

export function AuthModal() {
  const { isOpen, closeModal, title, description } = useAuthModalStore()
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        e.stopImmediatePropagation()
        e.preventDefault()
        closeModal()
      }
    }
    window.addEventListener('keydown', handleKeyDown, { capture: true })
    return () => window.removeEventListener('keydown', handleKeyDown, { capture: true })
  }, [isOpen, closeModal])

  const handleOAuthLogin = async (provider: 'google' | 'facebook') => {
    setLoading(true)
    setErrorMsg(null)
    const timer = setTimeout(() => setLoading(false), 10000)
    try {
      if (provider === 'google') {
        const result = await signInWithGoogle()
        // If native GoogleAuth or Supabase auth completed successfully, close modal
        if (result && 'session' in result && result.session) {
          closeModal()
        }
      } else {
        const redirectUrl = `${window.location.origin}/auth/callback`
        const { error } = await supabase.auth.signInWithOAuth({
          provider,
          options: {
            redirectTo: redirectUrl,
          },
        })
        if (error) throw error
      }
    } catch (err) {
      console.error('OAuth sign-in error:', err)
      const msg = err instanceof Error ? err.message : 'Sign-in failed.'
      setErrorMsg(msg)
      setLoading(false)
      clearTimeout(timer)
    }
  }

  if (!isOpen) return null

  const displayTitle = title || "Welcome to HPRIME"
  const displayDesc = description || "Sign in to sync your watch history, access your saved watchlist, and enjoy seamless streaming across all your devices."

  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation()
    if (e.target === e.currentTarget) {
      e.preventDefault()
      closeModal()
    }
  }

  const handleCloseButtonClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation()
    e.preventDefault()
    closeModal()
  }

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md pointer-events-auto animate-in fade-in duration-300"
      onClick={handleBackdropClick}
      onMouseDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
    >
      <div 
        className="relative w-full max-w-[420px] rounded-3xl bg-zinc-950/90 backdrop-blur-2xl border border-white/10 shadow-2xl shadow-purple-950/20 overflow-hidden text-white p-7 sm:p-9 animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
      >
        {/* Subtle Ambient Glow Effect */}
        <div className="absolute -top-24 -left-24 w-48 h-48 bg-purple-600/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-48 h-48 bg-indigo-600/20 rounded-full blur-3xl pointer-events-none" />

        {/* Close Button */}
        <button
          onClick={handleCloseButtonClick}
          disabled={loading}
          className="absolute right-5 top-5 rounded-full p-2 text-zinc-400 hover:bg-white/10 hover:text-white transition-all border-none bg-transparent cursor-pointer z-20 focus:outline-none disabled:opacity-30"
          aria-label="Close modal"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Header Icon & Title */}
        <div className="flex flex-col items-center text-center mt-2 mb-6">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-purple-500/20 to-indigo-500/20 border border-purple-500/30 flex items-center justify-center mb-4 text-purple-400 shadow-inner">
            <Sparkles className="w-6 h-6" />
          </div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white leading-snug">
            {displayTitle}
          </h2>
          <p className="mt-2 text-xs sm:text-sm leading-relaxed text-zinc-400 max-w-[320px]">
            {displayDesc}
          </p>
        </div>

        {/* Value Propositions */}
        <div className="my-6 rounded-2xl bg-white/[0.03] border border-white/[0.06] p-4 space-y-3">
          <div className="flex items-center gap-3 text-xs sm:text-sm text-zinc-300 font-medium">
            <CheckCircle2 className="w-4 h-4 text-purple-400 shrink-0" />
            <span>Sync watch progress across devices</span>
          </div>
          <div className="flex items-center gap-3 text-xs sm:text-sm text-zinc-300 font-medium">
            <CheckCircle2 className="w-4 h-4 text-purple-400 shrink-0" />
            <span>Save unlimited movies & shows</span>
          </div>
          <div className="flex items-center gap-3 text-xs sm:text-sm text-zinc-300 font-medium">
            <ShieldCheck className="w-4 h-4 text-purple-400 shrink-0" />
            <span>1-Tap secure native login</span>
          </div>
        </div>

        {errorMsg && (
          <div className="mb-4 rounded-xl bg-red-500/10 border border-red-500/20 p-3 text-center text-xs text-red-400">
            {errorMsg}
          </div>
        )}

        {/* Premium Google Sign-In Button */}
        <div className="mt-6">
          <button
            onClick={() => handleOAuthLogin('google')}
            disabled={loading}
            className="group relative flex w-full items-center justify-center gap-3 rounded-xl bg-white hover:bg-zinc-100 active:scale-[0.98] px-5 py-3.5 text-sm font-semibold text-zinc-950 transition-all border-none cursor-pointer disabled:opacity-60 shadow-lg shadow-white/5"
          >
            {loading ? (
              <div className="flex items-center gap-2 text-zinc-950 font-medium">
                <Loader2 className="h-4 w-4 animate-spin text-zinc-950" />
                <span>Signing in with Google...</span>
              </div>
            ) : (
              <>
                <svg className="h-4.5 w-4.5 shrink-0" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.15C3.27 21.3 7.35 24 12 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.25-.72-.38-1.49-.38-2.24s.13-1.52.38-2.24V6.61H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.39l3.99-3.15z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.35 0 3.27 2.7 1.29 6.61l3.99 3.15c.95-2.85 3.6-4.96 6.72-4.96z"
                  />
                </svg>
                <span>Continue with Google</span>
              </>
            )}
          </button>
        </div>

        {/* Working In-App Links for Terms & Privacy Policy */}
        <p className="mt-5 text-center text-[11px] text-zinc-500 font-normal leading-normal">
          By continuing, you agree to our{' '}
          <Link
            to="/terms"
            onClick={closeModal}
            className="text-zinc-400 hover:text-white underline underline-offset-2 transition-colors cursor-pointer"
          >
            Terms of Service
          </Link>{' '}
          and{' '}
          <Link
            to="/privacy"
            onClick={closeModal}
            className="text-zinc-400 hover:text-white underline underline-offset-2 transition-colors cursor-pointer"
          >
            Privacy Policy
          </Link>
          .
        </p>
      </div>
    </div>
  )
}
