import React, { useState, useEffect } from 'react'
import { Capacitor } from '@capacitor/core'
import { supabase } from '@/lib/supabase'
import { useUserStore } from '@/stores/useUserStore'

const ADMIN_EMAILS = [
  'hraj1137@gmail.com',
  (import.meta.env.VITE_DEV_ADMIN_EMAIL as string || '').toLowerCase()
].filter(Boolean)

export function DevLockGuard({ children }: { children: React.ReactNode }) {
  const [isUnlocked, setIsUnlocked] = useState(false)
  const [checking, setChecking] = useState(true)
  const [passcode, setPasscode] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const { user } = useUserStore()

  useEffect(() => {
    // 1. Native Platform (APK) always has 100% full access
    if (Capacitor.isNativePlatform()) {
      setIsUnlocked(true)
      setChecking(false)
      return
    }

    // 2. Check URL query params for dev key or saved local storage override
    if (typeof window !== 'undefined') {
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

  const handleAdminGoogleLogin = async () => {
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
    } catch (err: any) {
      setErrorMsg(err?.message || 'Google Auth failed')
    }
  }

  const handlePasscodeSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (passcode.trim() === 'hprime_dev_2026') {
      localStorage.setItem('hprime_dev_unlocked', 'true')
      setIsUnlocked(true)
      setErrorMsg('')
    } else {
      setErrorMsg('Invalid Developer Passcode')
    }
  }

  if (checking) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center font-sans">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-red-500 border-t-transparent rounded-full animate-spin"></div>
          <span className="text-zinc-400 text-xs font-mono tracking-widest uppercase">Verifying Dev Gatekeeper...</span>
        </div>
      </div>
    )
  }

  if (!isUnlocked) {
    return (
      <div className="min-h-screen bg-[#050505] text-white flex flex-col items-center justify-center px-4 font-sans relative overflow-hidden select-none">
        {/* Subtle Ambient Red Glow */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-red-600/10 rounded-full blur-[140px] pointer-events-none"></div>

        <div className="relative z-10 max-w-md w-full bg-zinc-950/80 border border-zinc-800/80 rounded-2xl p-8 shadow-2xl backdrop-blur-xl text-center flex flex-col items-center">
          {/* Logo Badge */}
          <div className="w-16 h-16 bg-red-600/10 border border-red-500/20 rounded-2xl flex items-center justify-center mb-6 shadow-inner">
            <svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" strokeWidth="2" className="text-red-500">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
          </div>

          <span className="text-[11px] font-mono tracking-widest uppercase bg-red-500/10 text-red-400 border border-red-500/20 px-3 py-1 rounded-full mb-3 font-semibold">
            Developer Mode Required
          </span>

          <h1 className="text-2xl font-black tracking-tight text-white mb-2">
            HPRIME Web Developer Portal
          </h1>

          <p className="text-zinc-400 text-sm mb-6 leading-relaxed">
            The web application is restricted to authorized developers (<code className="text-red-400 font-mono">hraj1137@gmail.com</code>). Public users should stream on the native Android APK.
          </p>

          {/* Admin Google Sign In */}
          <button
            onClick={handleAdminGoogleLogin}
            className="w-full h-12 bg-white hover:bg-zinc-100 text-zinc-950 font-bold text-sm rounded-xl transition-all duration-200 flex items-center justify-center gap-3 shadow-lg hover:shadow-white/10 mb-4"
          >
            <svg viewBox="0 0 24 24" width="18" height="18">
              <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"/>
              <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.29v3.15C3.26 21.3 7.31 24 12 24z"/>
              <path fill="#FBBC05" d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.29c-1.63 3.24-1.63 7.08 0 10.32l3.99-2.63z"/>
              <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.58l3.99 2.63c.95-2.83 3.6-4.46 6.72-4.46z"/>
            </svg>
            <span>Sign in with Admin Google Account</span>
          </button>

          {/* Download APK Link for Public */}
          <a
            href="https://hprime.xyz"
            className="w-full h-11 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 font-semibold text-xs rounded-xl transition-all duration-200 flex items-center justify-center gap-2 mb-6"
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            <span>Download HPRIME Android APK</span>
          </a>

          {/* Dev Passcode Override Form */}
          <form onSubmit={handlePasscodeSubmit} className="w-full pt-4 border-t border-zinc-900 flex flex-col gap-2">
            <span className="text-[10px] text-zinc-500 font-mono uppercase tracking-wider text-left">Developer Key Passcode</span>
            <div className="flex gap-2">
              <input
                type="password"
                placeholder="Enter dev passcode"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                className="flex-1 bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white placeholder-zinc-600 focus:outline-none focus:border-red-500 font-mono"
              />
              <button
                type="submit"
                className="bg-red-600 hover:bg-red-700 text-white font-bold text-xs px-4 py-2 rounded-lg transition-colors"
              >
                Unlock
              </button>
            </div>
            {errorMsg && <span className="text-red-400 text-[11px] text-left mt-1">{errorMsg}</span>}
          </form>
        </div>
      </div>
    )
  }

  return (
    <>
      {children}
      {/* Dev Mode Active Indicator Badge on Web */}
      {!Capacitor.isNativePlatform() && (
        <div className="fixed bottom-4 right-4 z-[9999] bg-zinc-950/90 border border-emerald-500/40 text-emerald-400 px-3 py-1.5 rounded-full text-[11px] font-mono font-bold shadow-2xl flex items-center gap-2 backdrop-blur-md">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
          <span>DEV MODE (`hraj1137@gmail.com`)</span>
        </div>
      )}
    </>
  )
}
