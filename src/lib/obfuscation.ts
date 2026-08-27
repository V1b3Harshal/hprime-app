/**
 * Hprime Opaque Share Token Encoding & Decoding (SPA Deep Linking)
 * Provides URL-safe obfuscation with tracking nonces to scramble URL patterns dynamically.
 */

export function encodeShareToken(id: number, type: "movie" | "tv"): string {
    const typeCode = type === "movie" ? "m" : "t";
    const nonce = Math.random().toString(36).substring(2, 7); // Dynamic noise makes share link pattern scramble uniquely on every share click
    const raw = `${typeCode}:${id}:${nonce}`;
    
    // Shift characters with XOR to mask plain-text structure from trivial base64 inspection
    const scrambled = raw.split("").map(c => {
        const code = c.charCodeAt(0);
        return String.fromCharCode(code ^ 42); // XOR mask key 42
    }).join("");
    
    // Convert to URL-safe Base64
    return btoa(unescape(encodeURIComponent(scrambled)))
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=/g, '');
}

export function decodeShareToken(token: string): { id: number; type: "movie" | "tv" } | null {
    if (!token) return null;
    try {
        let base64 = token.replace(/-/g, '+').replace(/_/g, '/');
        while (base64.length % 4) {
            base64 += '=';
        }
        const scrambled = decodeURIComponent(escape(atob(base64)));
        
        // Reverse XOR mask
        const raw = scrambled.split("").map(c => {
            const code = c.charCodeAt(0);
            return String.fromCharCode(code ^ 42);
        }).join("");
        
        const parts = raw.split(":");
        if (parts.length < 3) return null;
        
        const type = parts[0] === "m" ? "movie" : "tv";
        const id = parseInt(parts[1], 10);
        
        if (isNaN(id)) return null;
        return { id, type };
    } catch (e) {
        console.warn("Failed to decode share token:", e);
        return null;
    }
}
const STREAM_XOR_KEY = 42

export function encodeStreamToken(url: string): string {
    const ts = Date.now().toString(36)
    const nonce = Math.random().toString(36).substring(2, 8)
    const raw = `${ts}:${nonce}:${url}`
    const scrambled = raw.split("").map(c => String.fromCharCode(c.charCodeAt(0) ^ STREAM_XOR_KEY)).join("")
    return "hp_enc_" + btoa(unescape(encodeURIComponent(scrambled)))
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=/g, '')
}

export function decodeStreamToken(token: string): { url: string; nonce: string; ts: number } | null {
    if (!token || !token.startsWith("hp_enc_")) return null
    try {
        const b64 = token.replace("hp_enc_", "").replace(/-/g, '+').replace(/_/g, '/')
        let padded = b64
        while (padded.length % 4) padded += '='
        const scrambled = decodeURIComponent(escape(atob(padded)))
        const raw = scrambled.split("").map(c => String.fromCharCode(c.charCodeAt(0) ^ STREAM_XOR_KEY)).join("")
        const parts = raw.split(":")
        if (parts.length < 3) return null
        const ts = parseInt(parts[0], 36)
        const nonce = parts[1]
        const url = parts.slice(2).join(":")

        if (isNaN(ts) || Math.abs(Date.now() - ts) > 120000) {
            return null
        }
        return { url, nonce, ts }
    } catch {
        return null
    }
}
