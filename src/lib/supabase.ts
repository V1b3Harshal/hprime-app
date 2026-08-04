
import { createBrowserClient } from '@supabase/ssr';
import { Capacitor } from '@capacitor/core';
import { SecureStoragePlugin } from 'capacitor-secure-storage-plugin';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string) || '';
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string) || '';

if (!supabaseUrl || !supabaseAnonKey) {
    console.warn('Missing Supabase environment variables');
}

// Native Hardware Keychain / Keystore Storage Adapter for iOS and Android
const nativeSecureStorage = {
    async getItem(key: string): Promise<string | null> {
        try {
            const res = await SecureStoragePlugin.get({ key });
            return res.value;
        } catch {
            return null;
        }
    },
    async setItem(key: string, value: string): Promise<void> {
        try {
            await SecureStoragePlugin.set({ key, value });
        } catch (err) {
            console.warn('SecureStorage setItem error:', err);
        }
    },
    async removeItem(key: string): Promise<void> {
        try {
            await SecureStoragePlugin.remove({ key });
        } catch {}
    },
};

export const supabase = createBrowserClient(supabaseUrl, supabaseAnonKey, {
    auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storage: typeof window !== 'undefined' && Capacitor.isNativePlatform() ? nativeSecureStorage : localStorage,
        // Prevent Navigator LockManager timeout in dev / multi-tab scenarios
        lock: async (_name, _acquireTimeout, fn) => await fn(),
    },
});

