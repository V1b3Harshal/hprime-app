"use client"

/**
 * Client-to-Edge HMAC-SHA256 Dynamic Request Signer
 * Generates time-bounded cryptographic signatures and dynamic nonces
 * to authenticate all internal API & worker requests against replay and automated scrapers.
 */

const EPHEMERAL_HMAC_SECRET = 'hp_hmac_secret_ephemeral_2026'

/**
 * Derives an HMAC-SHA256 hex signature using the WebCrypto API.
 */
async function signHmacSha256(message: string, secret: string): Promise<string> {
  const enc = new TextEncoder()
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  )
  const signature = await crypto.subtle.sign('HMAC', key, enc.encode(message))
  const hashArray = Array.from(new Uint8Array(signature))
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('')
}

export interface SignedHeaders {
  'x-hp-t': string
  'x-hp-nonce': string
  'x-hp-sig': string
}

/**
 * Generates time-locked headers valid for a 30-second window.
 */
export async function generateSignedHeaders(payloadOrPath: string = ''): Promise<SignedHeaders> {
  const timestamp = Date.now().toString()
  const nonce = Math.random().toString(36).substring(2, 10) + Math.random().toString(36).substring(2, 10)
  const message = `${timestamp}:${nonce}:${payloadOrPath}`
  
  const signature = await signHmacSha256(message, EPHEMERAL_HMAC_SECRET)

  return {
    'x-hp-t': timestamp,
    'x-hp-nonce': nonce,
    'x-hp-sig': signature,
  }
}
