"use client"

import React, { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { Link } from '@tanstack/react-router'
import { supabase } from '@/lib/supabase'
import { signInWithGoogle } from '@/lib/auth-helper'
import { useAuthModalStore } from '@/stores/useAuthModalStore'
import { Badge } from '@/components/atoms/badge'
import { SquircleCard } from '@/components/atoms/squircle-card'
import { AnimatedHPrimeLogo } from '@/components/animated-hprime-logo'
import { ModalCloseButton } from '@/components/atoms/modal-close-button'
import { OAuthButton } from '@/components/molecules/oauth-button'
import { haptics } from '@/lib/haptics'
import { absorbGhostClicks } from '@/lib/ghost-click-preventer'

/**
 * AuthModal — High-craft cinema 1-tap sign-in dialog.
 * Grounded in Apple & Netflix mobile ergonomics with zero generic SaaS bloat.
 */
export function AuthModal() {
  const isOpen = useAuthModalStore((s) => s.isOpen)
  const closeModal = useAuthModalStore((s) => s.closeModal)
  const title = useAuthModalStore((s) => s.title)
  const description = useAuthModalStore((s) => s.description)

  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const mountTimeRef = React.useRef(Date.now())

  useEffect(() => {
    if (isOpen) {
      mountTimeRef.current = Date.now()
      setErrorMsg(null)
      setLoading(false)
    }
  }, [isOpen])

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
    haptics.medium()
    if (provider === 'google') {
      // Dismiss modal immediately before opening native Google Account chooser
      // so user returns seamlessly to authenticated content with 0ms lingering modal
      absorbGhostClicks(400)
      closeModal()
      try {
        await signInWithGoogle()
      } catch (err) {
        console.error('Google sign-in error:', err)
      }
      return
    }

    setLoading(true)
    setErrorMsg(null)
    const timer = setTimeout(() => setLoading(false), 10000)
    try {
      const redirectUrl = `${window.location.origin}/auth/callback`
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: redirectUrl,
        },
      })
      if (error) throw error
    } catch (err) {
      console.error('OAuth sign-in error:', err)
      const msg = err instanceof Error ? err.message : 'Sign-in failed.'
      setErrorMsg(msg)
    } finally {
      setLoading(false)
      clearTimeout(timer)
    }
  }

  if (!isOpen) return null
  if (typeof document === 'undefined') return null

  const displayTitle = title || "Sign In to HPRIME"
  const displayDesc = description || "Sign in to sync your progress, save watchlists, and stream in 4K across all your devices."

  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    // Ignore synthetic click events fired within 200ms of opening to avoid tap-through from trigger button
    if (Date.now() - mountTimeRef.current < 200) return
    if (e.target === e.currentTarget) {
      e.preventDefault()
      e.stopPropagation()
      haptics.soft()
      absorbGhostClicks(350)
      closeModal()
    }
  }

  const handleClose = () => {
    haptics.soft()
    absorbGhostClicks(350)
    closeModal()
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/50 backdrop-blur-md pointer-events-auto select-none transition-opacity duration-150 transform-gpu"
      onClick={handleBackdropClick}
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      {/* Clean Obsidian Squircle Dialog */}
      <SquircleCard
        variant="elevated"
        radius="xl"
        className="relative w-full max-w-[380px] p-6 sm:p-8 flex flex-col items-center text-center transform-gpu will-change-transform animate-in zoom-in-95 duration-150 border-white/[0.12] bg-[#141418] shadow-2xl shadow-black/90"
      >
        {/* Tactile Close Button */}
        <div className="absolute right-4 top-4">
          <ModalCloseButton
            onClose={handleClose}
            disabled={loading}
            size="sm"
            label="Close dialog"
          />
        </div>

        {/* Brand Logo & Heading */}
        <div className="flex flex-col items-center mt-2 mb-5">
          <AnimatedHPrimeLogo className="h-9 w-auto mb-3" />
          <h2 id="auth-modal-title" className="text-xl sm:text-2xl font-extrabold tracking-tight text-white leading-tight">
            {displayTitle}
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-white/60 max-w-[280px]">
            {displayDesc}
          </p>
        </div>

        {/* Error Alert */}
        {errorMsg && (
          <Badge variant="live" size="md" className="w-full justify-center mb-3 text-xs animate-none">
            {errorMsg}
          </Badge>
        )}

        {/* Tactile 1-Tap Google Sign-In Button */}
        <div className="w-full pt-1">
          <OAuthButton
            provider="google"
            onClick={() => handleOAuthLogin('google')}
            isLoading={loading}
            disabled={loading}
          />
        </div>

        {/* In-App Terms & Privacy Links */}
        <p className="mt-4 text-center text-[10.5px] text-white/40 font-normal leading-normal">
          By signing in, you agree to our{' '}
          <Link
            to="/terms"
            onClick={closeModal}
            className="text-white/60 hover:text-white underline underline-offset-2 transition-colors cursor-pointer"
          >
            Terms of Service
          </Link>{' '}
          and{' '}
          <Link
            to="/privacy"
            onClick={closeModal}
            className="text-white/60 hover:text-white underline underline-offset-2 transition-colors cursor-pointer"
          >
            Privacy Policy
          </Link>
          .
        </p>
      </SquircleCard>
    </div>,
    document.body
  )
}
