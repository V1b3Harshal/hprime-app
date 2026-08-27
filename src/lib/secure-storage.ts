"use client"

import { Capacitor } from '@capacitor/core'
import { SecureStoragePlugin } from 'capacitor-secure-storage-plugin'

/**
 * Android Keystore Encrypted Storage Adapter
 * Persists sensitive session tokens and encryption nonces in Android EncryptedSharedPreferences.
 */

const memoryFallback = new Map<string, string>()

export const secureStorage = {
  async set(key: string, value: string): Promise<void> {
    if (Capacitor.isNativePlatform()) {
      try {
        await SecureStoragePlugin.set({ key, value })
        return
      } catch (err) {
        console.warn('[SecureStorage] Native set error, falling back to memory:', err)
      }
    }
    memoryFallback.set(key, value)
    try {
      if (typeof window !== 'undefined') {
        window.sessionStorage.setItem(`__hp_${key}`, value)
      }
    } catch {}
  },

  async get(key: string): Promise<string | null> {
    if (Capacitor.isNativePlatform()) {
      try {
        const { value } = await SecureStoragePlugin.get({ key })
        return value || null
      } catch {
        // Key not found or error
      }
    }
    const memVal = memoryFallback.get(key)
    if (memVal !== undefined) return memVal
    try {
      if (typeof window !== 'undefined') {
        return window.sessionStorage.getItem(`__hp_${key}`)
      }
    } catch {}
    return null
  },

  async remove(key: string): Promise<void> {
    if (Capacitor.isNativePlatform()) {
      try {
        await SecureStoragePlugin.remove({ key })
      } catch {}
    }
    memoryFallback.delete(key)
    try {
      if (typeof window !== 'undefined') {
        window.sessionStorage.removeItem(`__hp_${key}`)
      }
    } catch {}
  },

  async clear(): Promise<void> {
    if (Capacitor.isNativePlatform()) {
      try {
        await SecureStoragePlugin.clear()
      } catch {}
    }
    memoryFallback.clear()
    try {
      if (typeof window !== 'undefined') {
        window.sessionStorage.clear()
      }
    } catch {}
  },
}
