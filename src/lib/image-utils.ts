export function getContentWorkerUrl(): string {
    if (typeof import.meta !== 'undefined' && import.meta.env) {
        return (import.meta.env.VITE_CONTENT_WORKER_URL as string) ||
               (import.meta.env.NEXT_PUBLIC_CONTENT_WORKER_URL as string) ||
               'https://content.hprime.xyz'
    }
    return 'https://content.hprime.xyz'
}

/**
 * Generates an instant CDN image URL.
 * Uses Worker proxy first with direct TMDB CDN fallback.
 */
export function getTmdbImage(path: string | null | undefined, size: string = 'w500'): string | null {
    if (!path) return null;
    if (path.startsWith('http')) return path;

    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    const workerUrl = getContentWorkerUrl()
    return `${workerUrl}/image/t/p/${size}${cleanPath}`;
}

/**
 * Resolves avatar image URLs securely, transforming external ImageKit absolute URLs 
 * into local proxy rewrites to prevent exposing third-party domains in the DOM.
 */
export function getAvatarUrl(url: string | null | undefined): string | undefined {
    if (!url) return undefined;
    
    if (url.includes("ik.imagekit.io/tbw5e1rlh/user_avatars/")) {
        return url.replace("https://ik.imagekit.io/tbw5e1rlh/user_avatars/", "/user_avatars/");
    }
    
    return url;
}
