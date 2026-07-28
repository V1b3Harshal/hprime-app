import { Capacitor } from '@capacitor/core'
import { GoogleAuth } from '@codetrix-studio/capacitor-google-auth'
import { supabase } from './supabase'

const ANDROID_CLIENT_ID = '838924024199-isiiq0ljke1ivhl42ukgkvhp09ap62d0.apps.googleusercontent.com'
const WEB_CLIENT_ID = '838924024199-oimmen488tn2k97a5o9eh13olsj2ivc6.apps.googleusercontent.com'

// Initialize GoogleAuth for native Android platform with Android Client ID & Web Server Client ID
if (Capacitor.isNativePlatform()) {
  try {
    GoogleAuth.initialize({
      clientId: ANDROID_CLIENT_ID,
      serverClientId: WEB_CLIENT_ID,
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
  // 1. Native Android / iOS 1-Tap Google Auth (No browser redirects, 100% native Android dialog)
  if (Capacitor.isNativePlatform()) {
    try {
      // Force clear cached account session so native account picker list always appears
      await GoogleAuth.signOut().catch(() => {})

      const googleUser = await GoogleAuth.signIn()
      const idToken = googleUser?.authentication?.idToken

      if (!idToken) {
        throw new Error('Google Sign-In failed to retrieve ID token.')
      }

      const { data, error } = await supabase.auth.signInWithIdToken({
        provider: 'google',
        token: idToken,
      })

      if (error) throw error
      return data
    } catch (nativeErr: any) {
      console.error('Native Google Auth Error:', nativeErr)
      throw new Error(nativeErr?.message || 'Native Google Sign-In failed.')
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
