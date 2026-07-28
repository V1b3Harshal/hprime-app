import { Capacitor } from '@capacitor/core'
import { App } from '@capacitor/app'
import { Browser } from '@capacitor/browser'
import { GoogleAuth } from '@codetrix-studio/capacitor-google-auth'
import { supabase } from './supabase'

// Initialize GoogleAuth for native platform
if (Capacitor.isNativePlatform()) {
  try {
    GoogleAuth.initialize({
      clientId: '939886475736-v57b328a6f0q7f6424s1m01.apps.googleusercontent.com', // Standard Web Client ID
      scopes: ['profile', 'email'],
      grantOfflineAccess: true,
    })
  } catch (e) {
    console.warn('GoogleAuth init failed:', e)
  }

  // Listen for Deep Link callbacks when auth completes in Browser Custom Tab
  App.addListener('appUrlOpen', async (data) => {
    try {
      const url = new URL(data.url)
      // Check if URL contains hash parameters or code from auth callback
      if (url.pathname.includes('/auth/callback') || url.hash.includes('access_token') || url.search.includes('code')) {
        await Browser.close()

        // Extract session from URL hash or code
        if (url.hash) {
          const params = new URLSearchParams(url.hash.replace('#', ''))
          const accessToken = params.get('access_token')
          const refreshToken = params.get('refresh_token')
          if (accessToken && refreshToken) {
            await supabase.auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken,
            })
          }
        } else if (url.searchParams.has('code')) {
          const code = url.searchParams.get('code')!
          await supabase.auth.exchangeCodeForSession(code)
        }
      }
    } catch (err) {
      console.error('Error handling deep link auth callback:', err)
    }
  })
}

export async function signInWithGoogle() {
  // 1. Native Android / iOS 1-Tap Auth Flow
  if (Capacitor.isNativePlatform()) {
    try {
      // Try 1-Tap Native Google Auth
      const googleUser = await GoogleAuth.signIn()
      const idToken = googleUser?.authentication?.idToken

      if (idToken) {
        const { data, error } = await supabase.auth.signInWithIdToken({
          provider: 'google',
          token: idToken,
        })
        if (error) throw error
        return data
      }
    } catch (nativeErr: any) {
      console.warn('Native Google Auth failed/canceled, falling back to Browser Custom Tab:', nativeErr)
    }

    // 2. Fallback to In-App Chrome Custom Tab OAuth
    const redirectUrl = 'https://hprime.xyz/auth/callback'
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: redirectUrl,
        skipBrowserRedirect: true,
      },
    })

    if (error) throw error
    if (data?.url) {
      await Browser.open({ url: data.url, windowName: '_self' })
    }
    return data
  }

  // 3. Standard Web Browser Flow
  const redirectUrl = `${window.location.origin}/auth/callback`
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: redirectUrl,
    },
  })
  if (error) throw error
  return data
}
