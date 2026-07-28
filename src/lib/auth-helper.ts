import { Capacitor } from '@capacitor/core'
import { SocialLogin } from '@capgo/capacitor-social-login'
import { supabase } from './supabase'
import { sileo } from './custom-toast'

// Web Client ID registered in Google Cloud Console
const WEB_CLIENT_ID = '838924024199-oimmen488tn2k97a5o9eh13olsj2ivc6.apps.googleusercontent.com'

// Initialize SocialLogin for native Android platform using modern Credential Manager
if (Capacitor.isNativePlatform()) {
  SocialLogin.initialize({
    google: {
      webClientId: WEB_CLIENT_ID,
    },
  }).catch((e) => {
    console.warn('SocialLogin init failed:', e)
  })
}

export async function signOutFromGoogle() {
  if (Capacitor.isNativePlatform()) {
    try {
      await SocialLogin.logout({ provider: 'google' })
    } catch (e) {
      console.warn('SocialLogin logout failed/ignored:', e)
    }
  }
}

export async function signInWithGoogle() {
  // 1. Native Android 1-Tap Google Auth (Android 14/15 Credential Manager)
  if (Capacitor.isNativePlatform()) {
    try {
      // Clear cached session so account picker bottom sheet pops up every time
      await SocialLogin.logout({ provider: 'google' }).catch(() => {})

      const response = await SocialLogin.login({
        provider: 'google',
        options: {
          scopes: ['profile', 'email'],
        },
      })

      const res = response.result as any
      const idToken = res?.idToken || res?.token || res?.authentication?.idToken
      if (!idToken) {
        throw new Error('Google Sign-In returned empty ID token.')
      }

      const { data, error } = await supabase.auth.signInWithIdToken({
        provider: 'google',
        token: idToken,
      })

      if (error) throw error
      return data
    } catch (nativeErr: any) {
      console.error('🚨 Native Google Auth Error:', nativeErr)
      const detail = typeof nativeErr === 'object' ? (nativeErr?.message || nativeErr?.error || JSON.stringify(nativeErr)) : String(nativeErr)
      sileo.error({
        title: 'Google Sign-In Error',
        description: detail
      })
      throw new Error(`Google Sign-In Error: ${detail}`)
    }
  }

  // 2. Standard Web Browser Flow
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
