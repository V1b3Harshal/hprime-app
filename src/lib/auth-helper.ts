import { Capacitor } from '@capacitor/core'
import { GoogleAuth } from '@codetrix-studio/capacitor-google-auth'
import { supabase } from './supabase'
import { sileo } from './custom-toast'

// Web Client ID used by Google Play Services to generate server OAuth ID Tokens
const WEB_CLIENT_ID = '838924024199-oimmen488tn2k97a5o9eh13olsj2ivc6.apps.googleusercontent.com'

// Initialize GoogleAuth for native Android platform
if (Capacitor.isNativePlatform()) {
  try {
    GoogleAuth.initialize({
      clientId: WEB_CLIENT_ID,
      scopes: ['profile', 'email'],
      grantOfflineAccess: true,
    })
  } catch (e) {
    console.warn('GoogleAuth init failed:', e)
  }
}

export async function signOutFromGoogle() {
  if (Capacitor.isNativePlatform()) {
    try {
      await GoogleAuth.signOut()
    } catch (e) {
      console.warn('GoogleAuth signOut failed/ignored:', e)
    }
  }
}

export async function signInWithGoogle() {
  // 1. Native Android 1-Tap Google Auth
  if (Capacitor.isNativePlatform()) {
    try {
      // Force clear cached account session so native account picker list always appears
      await GoogleAuth.signOut().catch(() => {})

      const googleUser = await GoogleAuth.signIn()
      const idToken = googleUser?.authentication?.idToken

      if (!idToken) {
        throw new Error('Google Sign-In returned empty ID token. Check Google Cloud OAuth setup.')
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
        title: 'Google Sign-In Diagnostic',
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
