// eslint-disable-next-line @typescript-eslint/no-unused-vars
const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

const WORKER_URL = process.env.NEXT_PUBLIC_CONTENT_WORKER_URL || 'https://content.hprime.xyz';

/**
 * Generates an instant, zero-latency TMDB CDN image URL.
 * Uses TMDB's free global Fastly/BunnyCDN infrastructure directly to preserve
 * Cloudflare Free Tier daily worker limits and eliminate proxy hanging.
 * 
 * @param path - The TMDB image path (starting with /) or a full URL
 * @param size - TMDB size string (default: 'w500')
 */
export function getTmdbImage(path: string | null | undefined, size: string = 'w500'): string | null {
    if (!path) return null;

    // If it's already a full URL (e.g. Supabase storage or external), return it
    if (path.startsWith('http')) return path;

    const cleanPath = path.startsWith('/') ? path : `/${path}`;

    // Direct TMDB CDN URL loads instantly without consuming Cloudflare Worker daily subrequest limits
    return `https://image.tmdb.org/t/p/${size}${cleanPath}`;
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
