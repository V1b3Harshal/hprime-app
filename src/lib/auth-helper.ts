import { Capacitor } from '@capacitor/core'
import { GoogleAuth } from '@codetrix-studio/capacitor-google-auth'
import { supabase } from './supabase'

// Initialize GoogleAuth for native Android platform
if (Capacitor.isNativePlatform()) {
  try {
    GoogleAuth.initialize({
      clientId: '838924024199-oimmen488tn2k97a5o9eh13olsj2ivc6.apps.googleusercontent.com',
      scopes: ['profile', 'email'],
      grantOfflineAccess: true,
    })
  } catch (e) {
    console.warn('GoogleAuth init failed:', e)
  }
}

export async function signInWithGoogle() {
  // 1. Native Android / iOS 1-Tap Google Auth (No browser redirects)
  if (Capacitor.isNativePlatform()) {
    try {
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
