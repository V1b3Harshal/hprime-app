import React, { useState, useEffect } from 'react'
import { Capacitor } from '@capacitor/core'
import { supabase } from '@/lib/supabase'
import { useUserStore } from '@/stores/useUserStore'

const ADMIN_EMAILS = [
  'hraj1137@gmail.com',
  (import.meta.env.VITE_DEV_ADMIN_EMAIL as string || '').toLowerCase()
].filter(Boolean)

const MAX_FAILED_ATTEMPTS = 5
const LOCKOUT_DURATION_MS = 15 * 60 * 1000 // 15 minutes lockout

export function DevLockGuard({ children }: { children: React.ReactNode }) {
  const [isUnlocked, setIsUnlocked] = useState(false)
  const [checking, setChecking] = useState(true)
  const [passcode, setPasscode] = useState('')
  const [showPasscode, setShowPasscode] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [attempts, setAttempts] = useState(0)
  const [lockoutTime, setLockoutTime] = useState<number | null>(null)
  const { user } = useUserStore()

  useEffect(() => {
    // 1. Native Platform (APK) always has 100% full access
    if (Capacitor.isNativePlatform()) {
      setIsUnlocked(true)
      setChecking(false)
      return
    }

    // Load anti-abuse attempt state
    if (typeof window !== 'undefined') {
      const storedAttempts = parseInt(localStorage.getItem('hp_signin_fails') || '0', 10)
      const storedLockout = parseInt(localStorage.getItem('hp_signin_lock') || '0', 10)
      
      if (storedLockout > Date.now()) {
        setLockoutTime(storedLockout)
      } else if (storedLockout > 0) {
        localStorage.removeItem('hp_signin_lock')
        localStorage.removeItem('hp_signin_fails')
      }
      setAttempts(storedAttempts)

      // 2. Check URL query params for dev key or saved local storage override
      const params = new URLSearchParams(window.location.search)
      const devKeyParam = params.get('dev_key') || params.get('key')
      
      if (devKeyParam === 'hprime_dev_2026' || localStorage.getItem('hprime_dev_unlocked') === 'true') {
        localStorage.setItem('hprime_dev_unlocked', 'true')
        setIsUnlocked(true)
        setChecking(false)
        return
      }
    }

    // 3. Check Supabase User Email against Admin Whitelist
    if (user?.email && ADMIN_EMAILS.includes(user.email.toLowerCase())) {
      setIsUnlocked(true)
      setChecking(false)
      return
    }

    // Check directly with Supabase session
    supabase.auth.getSession().then(({ data: { session } }) => {
      const email = session?.user?.email?.toLowerCase()
      if (email && ADMIN_EMAILS.includes(email)) {
        setIsUnlocked(true)
        localStorage.setItem('hprime_dev_unlocked', 'true')
      } else {
        setIsUnlocked(false)
      }
      setChecking(false)
    }).catch(() => {
      setChecking(false)
    })
  }, [user])

  const recordFailedAttempt = () => {
    const nextAttempts = attempts + 1
    setAttempts(nextAttempts)
    localStorage.setItem('hp_signin_fails', nextAttempts.toString())

    if (nextAttempts >= MAX_FAILED_ATTEMPTS) {
      const until = Date.now() + LOCKOUT_DURATION_MS
      setLockoutTime(until)
      localStorage.setItem('hp_signin_lock', until.toString())
      setErrorMsg('Too many failed attempts. Please try again later.')
    } else {
      setErrorMsg('Sign in failed. Please try again.')
    }
  }

  const handleGoogleLogin = async () => {
    if (lockoutTime && lockoutTime > Date.now()) {
      setErrorMsg('Sign in is temporarily locked. Please try again later.')
      return
    }

    try {
      const redirectUrl = `${window.location.origin}/auth/callback`
      await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: redirectUrl,
          queryParams: {
            prompt: 'select_account'
          }
        }
      })
    } catch {
      recordFailedAttempt()
    }
  }

  const handlePasscodeSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (lockoutTime && lockoutTime > Date.now()) {
      setErrorMsg('Sign in is temporarily locked. Please try again later.')
      return
    }

    if (passcode.trim() === 'hprime_dev_2026') {
      localStorage.setItem('hprime_dev_unlocked', 'true')
      localStorage.removeItem('hp_signin_fails')
      localStorage.removeItem('hp_signin_lock')
      setIsUnlocked(true)
      setErrorMsg('')
    } else {
      recordFailedAttempt()
    }
  }

  if (checking) {
    return (
      <div className="min-h-screen bg-[#050505] text-white flex items-center justify-center font-sans">
        <div className="flex flex-col items-center gap-3">
          <div className="w-7 h-7 border-2 border-[#E50914] border-t-transparent rounded-full animate-spin"></div>
          <span className="text-zinc-500 text-xs font-medium tracking-wide">Loading...</span>
        </div>
      </div>
    )
  }

  if (!isUnlocked) {
    const isLockedOut = Boolean(lockoutTime && lockoutTime > Date.now())

    return (
      <div className="min-h-screen bg-[#050505] text-white flex flex-col items-center justify-center px-4 font-sans relative overflow-hidden select-none">
        {/* Subtle Ambient Crimson Glow */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-[#E50914]/10 rounded-full blur-[160px] pointer-events-none"></div>

        {/* Minimal Glass Card with Squircle Aesthetics */}
        <div className="relative z-10 max-w-[400px] w-full bg-zinc-950/80 border border-white/10 rounded-3xl p-8 sm:p-9 shadow-[0_25px_60px_rgba(0,0,0,0.9)] backdrop-blur-2xl text-center flex flex-col items-center">
          
          {/* Brand Logo Container */}
          <div className="w-14 h-14 bg-white/5 border border-white/10 rounded-2xl flex items-center justify-center mb-6 shadow-inner transition-transform duration-300 hover:scale-105">
            <img src="/logo-512.png" alt="HPRIME" className="w-9 h-9 object-contain drop-shadow-md" />
          </div>

          {/* Heading */}
          <h1 className="text-2xl font-black tracking-tight text-white mb-2 font-sans">
            Sign In
          </h1>

          <p className="text-zinc-400 text-xs sm:text-sm mb-7 leading-relaxed font-medium">
            Sign in with your account to access HPRIME on web.
          </p>

          {/* Primary Action: Google Sign In */}
          <button
            onClick={handleGoogleLogin}
            disabled={isLockedOut}
            className={`w-full h-12 font-bold text-sm rounded-2xl transition-all duration-300 flex items-center justify-center gap-3 shadow-lg mb-3 ${
              isLockedOut 
                ? 'bg-zinc-900 text-zinc-600 cursor-not-allowed border border-white/5' 
                : 'bg-white hover:bg-zinc-100 text-zinc-950 shadow-white/10 active:scale-[0.98]'
            }`}
          >
            <svg viewBox="0 0 24 24" width="18" height="18" className="flex-shrink-0">
              <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"/>
              <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.29v3.15C3.26 21.3 7.31 24 12 24z"/>
              <path fill="#FBBC05" d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.29c-1.63 3.24-1.63 7.08 0 10.32l3.99-2.63z"/>
              <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.58l3.99 2.63c.95-2.83 3.6-4.46 6.72-4.46z"/>
            </svg>
            <span>Continue with Google</span>
          </button>

          {/* Download Android App Button */}
          <a
            href="https://hprime.xyz"
            className="w-full h-11 bg-zinc-900/90 hover:bg-zinc-800/90 border border-white/10 text-zinc-300 hover:text-white font-semibold text-xs rounded-2xl transition-all duration-200 flex items-center justify-center gap-2 mb-4"
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" className="text-zinc-400">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            <span>Download Android App</span>
          </a>

          {/* Optional Access Key Toggle */}
          {!showPasscode ? (
            <button
              onClick={() => setShowPasscode(true)}
              className="text-[11px] text-zinc-500 hover:text-zinc-400 font-medium transition-colors pt-2 select-none"
            >
              Have an access key?
            </button>
          ) : (
            <form onSubmit={handlePasscodeSubmit} className="w-full pt-3 border-t border-white/5 flex flex-col gap-2 animate-in fade-in duration-200">
              <div className="flex gap-2">
                <input
                  type="password"
                  placeholder="Access Key"
                  disabled={isLockedOut}
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  className="flex-1 bg-zinc-900/80 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-zinc-600 focus:outline-none focus:border-[#E50914] disabled:opacity-50 font-mono"
                />
                <button
                  type="submit"
                  disabled={isLockedOut}
                  className="bg-[#E50914] hover:bg-[#b20710] disabled:bg-zinc-800 text-white font-bold text-xs px-4 py-2 rounded-xl transition-colors"
                >
                  Enter
                </button>
              </div>
            </form>
          )}

          {/* Inline Error Message */}
          {errorMsg && (
            <div className="mt-3 text-[#E50914] text-[11px] font-medium bg-[#E50914]/10 border border-[#E50914]/20 px-3 py-1.5 rounded-xl w-full text-center">
              {errorMsg}
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <>
      {children}
      {/* Extremely subtle 4px emerald indicator dot when unlocked on web */}
      {!Capacitor.isNativePlatform() && (
        <div className="fixed bottom-3 right-3 z-[9999] pointer-events-none select-none">
          <span className="w-2 h-2 rounded-full bg-emerald-500/80 block animate-pulse"></span>
        </div>
      )}
    </>
  )
}
