/* eslint-disable @typescript-eslint/no-explicit-any */
import { Capacitor } from '@capacitor/core'
import { SocialLogin } from '@capgo/capacitor-social-login'
import { supabase } from './supabase'
import { sileo } from './custom-toast'

// Web Client ID registered in Google Cloud Console
const WEB_CLIENT_ID = '838924024199-oimmen488tn2k97a5o9eh13olsj2ivc6.apps.googleusercontent.com'

// Initialize SocialLogin for native Android platform using modern Credential Manager (mode: online)
if (Capacitor.isNativePlatform()) {
  SocialLogin.initialize({
    google: {
      webClientId: WEB_CLIENT_ID,
      mode: 'online',
    },
  }).catch((e) => {
    console.warn('SocialLogin init failed:', e)
  })
}

/**
 * Generates a random raw nonce and its SHA-256 hash for Supabase Auth anti-replay security
 */
async function generateNonce(): Promise<{ rawNonce: string; hashedNonce: string }> {
  const rawNonce = crypto.randomUUID()
  const encoder = new TextEncoder()
  const encodedNonce = encoder.encode(rawNonce)
  const hashBuffer = await crypto.subtle.digest('SHA-256', encodedNonce)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  const hashedNonce = hashArray.map(b => b.toString(16).padStart(2, '0')).join('')
  return { rawNonce, hashedNonce }
}

export async function signOutFromGoogle() {
  if (Capacitor.isNativePlatform()) {
    try {
      await SocialLogin.logout({ provider: 'google' })
    } catch (e) {
      console.warn('SocialLogin logout failed/ignored:', e)
    }
  }
  await supabase.auth.signOut()
}

export async function signInWithGoogle() {
  if (!Capacitor.isNativePlatform()) {
    throw new Error('Google Sign-In is configured exclusively for native mobile devices.')
  }

  try {
    // 1. Generate SHA-256 cryptographic anti-replay nonce
    const { rawNonce, hashedNonce } = await generateNonce()

    // 2. Request native Google Credential Manager token with hashed nonce
    const response = await SocialLogin.login({
      provider: 'google',
      options: {
        nonce: hashedNonce,
      },
    })

    const res = response.result as any
    const idToken = res?.idToken || res?.token || res?.authentication?.idToken
    if (!idToken) {
      throw new Error('Google Sign-In returned empty ID token.')
    }

    // 3. Authenticate with Supabase using ID token & original raw nonce
    const { data, error } = await supabase.auth.signInWithIdToken({
      provider: 'google',
      token: idToken,
      nonce: rawNonce,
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
