import axios, { AxiosAdapter, AxiosError, AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { Capacitor } from '@capacitor/core';
import { supabase } from '@/lib/supabase';
import { getFingerprintSync, initFingerprint } from '@/lib/fingerprint';
import { getDeviceIdSync } from '@/lib/device';
import { generateHmacSignature, generateSecureNonce } from '@/lib/security';

// Pre-warm fingerprint on module load (client-side only)
if (typeof window !== 'undefined') {
    initFingerprint()
}

declare module 'axios' {
    export interface InternalAxiosRequestConfig {
        _skipCache?: boolean;
    }
}

// --- SIMPLE IN-MEMORY + LOCALSTORAGE TTL CACHE (Client-side 24h Server Offloader) ---
const cache = new Map<string, { data: unknown; expiry: number }>();
const CACHE_TTL = 24 * 60 * 60 * 1000; // 24 Hours persistent cache

export function clearApiCache() {
    cache.clear();
    if (typeof window !== 'undefined' && window.localStorage) {
        try {
            const keysToRemove: string[] = [];
            for (let i = 0; i < localStorage.length; i++) {
                const key = localStorage.key(i);
                if (key && (key.startsWith('hp_c_') || key.startsWith('hprime_') || key.startsWith('cache_'))) {
                    keysToRemove.push(key);
                }
            }
            keysToRemove.forEach(k => localStorage.removeItem(k));
        } catch { }
    }
}

function getNormalizedBaseUrl(url: string, currentBaseUrl: string): string {
    const isContentWorkerRoute = (
        url.includes('/movies/') ||
        url.includes('/tv-series/') ||
        url.includes('/discover') ||
        url.includes('/trakt/') ||
        url.includes('/trending/') ||
        url.startsWith('/movie/') ||
        url.startsWith('/tv/') ||
        url.includes('/movie/') ||
        url.includes('/tv/')
    );
    if (isContentWorkerRoute) {
        return (import.meta.env.VITE_CONTENT_WORKER_URL as string) || 'https://content.hprime.xyz';
    }
    return currentBaseUrl;
}

function getCacheKey(config: InternalAxiosRequestConfig): string {
    const url = config.url || '';
    const baseURL = getNormalizedBaseUrl(url, config.baseURL || getApiBaseUrl());
    return `${baseURL}${url}${JSON.stringify(config.params || {})}`;
}

function tryReadCache(config: InternalAxiosRequestConfig): unknown | undefined {
    const key = getCacheKey(config);
    const cached = cache.get(key);
    if (cached && cached.expiry > Date.now()) {
        return cached.data;
    }
    if (cached) cache.delete(key);

    // Try reading safe public media metadata from localStorage for 24h persistence
    if (typeof window !== 'undefined' && window.localStorage) {
        try {
            const raw = localStorage.getItem(`hp_c_v2_${key}`);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed.expiry > Date.now()) {
                    cache.set(key, parsed);
                    return parsed.data;
                }
                localStorage.removeItem(`hp_c_v2_${key}`);
            }
        } catch { }
    }
    return undefined;
}

function writeCache(config: InternalAxiosRequestConfig, data: unknown) {
    const method = config.method?.toLowerCase();
    const url = config.url || '';
    if (method === 'get' && !config._skipCache) {
        const key = getCacheKey(config);
        const item = { data, expiry: Date.now() + CACHE_TTL };
        cache.set(key, item);

        // Only store safe public content rows in localStorage (no auth, user, or private data)
        const isPublicRoute = (
            url.includes('/trending') ||
            url.includes('/discover') ||
            url.includes('/movies/') ||
            url.includes('/tv-series/') ||
            url.startsWith('/movie/') ||
            url.startsWith('/tv/')
        ) && !url.includes('/user') && !url.includes('/auth') && !url.includes('/admin');

        if (isPublicRoute && typeof window !== 'undefined' && window.localStorage) {
            try {
                localStorage.setItem(`hp_c_v2_${key}`, JSON.stringify(item));
            } catch { }
        }
    }
}

export const getApiBaseUrl = () => {
    const envUrl = (import.meta.env.VITE_API_URL as string) || '';
    if (envUrl && !envUrl.includes('localhost')) {
        return envUrl;
    }
    if (Capacitor.isNativePlatform() || (typeof window !== 'undefined' && window.location.hostname !== 'localhost')) {
        return 'https://api.hprime.xyz';
    }
    return envUrl || 'http://localhost:3000';
};

export const API_BASE_URL = getApiBaseUrl();

// Create Axios instance for the main backend
export const api = axios.create({
    baseURL: API_BASE_URL,
    timeout: 60000,
});

// --- CACHE ADAPTER: intercepts request & returns cached GETs instantly ---
// In Axios 1.7+, `defaults.adapter` is an array of names (e.g. ['xhr','http','fetch']),
// NOT a callable function. We must resolve it via axios.getAdapter() first.
const resolvedAdapter: AxiosAdapter = axios.getAdapter(api.defaults.adapter as string | string[]);

api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const method = config.method?.toLowerCase();
    const url = config.url || '';

    const isCacheable = method === 'get' &&
        !url.includes('/v1/admin') &&
        !url.includes('/v1/user/session') &&
        !url.includes('/v1/user/profile') &&
        !url.includes('/watch-sessions');

    if (isCacheable && !config._skipCache) {
        const cached = tryReadCache(config);
        if (cached !== undefined) {
            // Return synthetic AxiosResponse
            return {
                data: cached,
                status: 200,
                statusText: 'OK (cached)',
                headers: {},
                config,
                request: undefined,
            } as AxiosResponse;
        }
    }

    // Fall through to the real, resolved adapter function
    const response = await resolvedAdapter(config);
    writeCache(config, response.data);
    return response;
};

// Request interceptor: Smart Routing & HMAC Request Integrity
api.interceptors.request.use(
    async (config: InternalAxiosRequestConfig) => {
        const url = config.url || '';
        const ts = Date.now();
        const nonce = generateSecureNonce();
        const method = config.method || 'GET';

        try {
            const token = await getValidToken();
            const sig = await generateHmacSignature(method, url, ts, nonce, config.data, token);
            config.headers['x-hp-sig'] = sig;
            config.headers['x-hp-t'] = ts.toString();
            config.headers['x-hp-nonce'] = nonce;
        } catch {
            config.headers['x-hp-sig'] = 'fallback';
            config.headers['x-hp-t'] = ts.toString();
            config.headers['x-hp-nonce'] = nonce;
        }

        // --- 1. LOCAL API ROUTING (Next.js server-side routes) ---
        if (url.startsWith('/api/')) {
            config.baseURL = '';
            return config;
        }

        // --- 2. SEARCH SECURE PROXY ROUTING ---
        if (url.includes('/search/agent')) {
            config.baseURL = '';
            config.url = '/api/proxy/search';
            return config;
        }

        if (url.includes('/search/multi')) {
            config.baseURL = '';
            config.url = '/api/search/multi';
            return config;
        }

        // Keep /suggest on the Search Worker (autocomplete/suggestions only)
        if (url.includes('/suggest')) {
            const searchWorkerUrl = import.meta.env.VITE_SEARCH_WORKER_URL as string;
            if (searchWorkerUrl) {
                config.baseURL = searchWorkerUrl;
                return config;
            }
        }

        // --- 2. CONTENT WORKER ROUTING (GET Only) ---
        const methodLower = (config.method || 'GET').toLowerCase();
        if (methodLower === 'get' && (
            url.includes('/movies/') ||
            url.includes('/tv-series/') ||
            url.includes('/discover') ||
            url.includes('/trakt/') ||
            url.includes('/trending/') ||
            url.startsWith('/movie/') ||
            url.startsWith('/tv/') ||
            url.includes('/movie/') ||
            url.includes('/tv/')
        )) {
            const WORKER_URL = (import.meta.env.VITE_CONTENT_WORKER_URL as string) || 'https://content.hprime.xyz';
            if (WORKER_URL) {
                let workerPath = url;
                if (url.includes('/movies/')) {
                    workerPath = url.replace('/movies/', '/movie/');
                } else if (url.includes('/tv-series/')) {
                    workerPath = url.replace('/tv-series/', '/tv/');
                }

                try {
                    const { data: { session } } = await supabase.auth.getSession();
                    const user = session?.user;
                    if (user?.user_metadata?.role === 'admin' || user?.app_metadata?.role === 'admin') {
                        config.baseURL = '';
                        config.url = `/api/proxy/content`;
                        config.params = { path: workerPath };
                        delete config.headers.Authorization;
                        return config;
                    }
                    // eslint-disable-next-line @typescript-eslint/no-unused-vars
                } catch (e) { }

                config.baseURL = WORKER_URL;
                config.url = workerPath;
                delete config.headers.Authorization;
                return config;
            }
        }

        // --- 3. BACKEND ROUTING (Default) ---
        try {
            const token = await getValidToken();
            if (token) {
                config.headers.Authorization = `Bearer ${token}`;
            }
            const fp = getFingerprintSync();
            if (fp) {
                config.headers['x-fingerprint'] = fp;
            }
            const deviceId = getDeviceIdSync();
            if (deviceId) {
                config.headers['x-hp-device-id'] = deviceId;
            }
        } catch (e) {
            // Mask logs in production
        }

        return config;
    },
    (error: AxiosError) => Promise.reject(error)
);

// Singleton promise for session fetching
let sessionPromise: Promise<string | null> | null = null;

async function getValidToken() {
    if (sessionPromise) return sessionPromise;

    sessionPromise = (async () => {
        try {
            const timeoutPromise = new Promise<null>((resolve) => setTimeout(() => resolve(null), 3000));
            const sessionPromiseInner = supabase.auth.getSession().then(res => res.data?.session?.access_token || null).catch(() => null);
            const token = await Promise.race([sessionPromiseInner, timeoutPromise]);
            return token;
        } catch (e) {
            return null;
        } finally {
            setTimeout(() => { sessionPromise = null; }, 1000);
        }
    })();

    return sessionPromise;
}


let isRedirecting = false;
api.interceptors.response.use(
    (response: AxiosResponse) => {
        // No-op: cache write is now handled by adapter
        return response;
    },
    (error: unknown) => {
        const axiosError = error as AxiosError;
        const isLogoutRequest = axiosError.config?.url?.includes('/v1/auth/logout');
        const resData = axiosError.response?.data as Record<string, unknown> | undefined;
        const isDisplaced = (axiosError.response?.status === 401 || axiosError.response?.status === 409) && resData?.code === 'SESSION_DISPLACED';

        if (isDisplaced && !isLogoutRequest) {
            console.warn('[API] Session displaced by another device:', resData?.activeDeviceName);
            if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('hprime:session-displaced', {
                    detail: {
                        activeDeviceName: resData?.activeDeviceName || 'Another Device',
                        message: resData?.message || 'Your account was accessed on another device.'
                    }
                }));
            }
        } else if (axiosError.response?.status === 401 && !isLogoutRequest) {
            console.warn('[API] Received 401 Unauthorized from backend endpoint:', axiosError.config?.url)
            if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('hprime:session_superseded', {
                    detail: { reason: resData?.message || 'Logged in from another device' }
                }))
            }
        }

        const isBanned = axiosError.response?.status === 403 && (axiosError.response?.data as Record<string, unknown>)?.code === 'ACCOUNT_BANNED';
        const isUnverified = axiosError.response?.status === 403 && 
            ((axiosError.response?.data as Record<string, unknown>)?.error as Record<string, unknown>)?.code === 'EMAIL_NOT_VERIFIED';

        if (isBanned) {
            if (typeof window !== 'undefined' && !isRedirecting) {
                isRedirecting = true;
                window.location.href = '/banned';
            }
        } else if (isUnverified) {
            if (typeof window !== 'undefined' && !isRedirecting) {
                isRedirecting = true;
                if (!window.location.pathname.startsWith('/login')) {
                    window.location.href = '/login?error=email_not_verified';
                } else {
                    isRedirecting = false;
                }
            }
        }

        // --- AUTOMATIC SILENT RETRY ON GET TIMEOUT / 5XX GLITCHES ---
        const config = axiosError.config as InternalAxiosRequestConfig & { _retryCount?: number };
        const isGetMethod = config?.method?.toLowerCase() === 'get';
        const isRetryableError = !axiosError.response || (axiosError.response.status >= 500 && axiosError.response.status <= 599);

        if (isGetMethod && isRetryableError && config) {
            config._retryCount = (config._retryCount || 0) + 1;
            if (config._retryCount <= 2) {
                const backoffDelay = config._retryCount * 250;
                return new Promise((resolve) => {
                    setTimeout(() => {
                        resolve(api(config));
                    }, backoffDelay);
                });
            }
        }

        return Promise.reject(error);
    }
);
