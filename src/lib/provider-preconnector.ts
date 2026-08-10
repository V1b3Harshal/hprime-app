/**
 * Adaptive Provider Selection Engine - Idempotent DNS/TLS Preconnector
 */

const TOP_THREE_ORIGINS = [
  'https://peachify.top',
  'https://vidlink.pro',
  'https://vidsrc-embed.ru',
];

const insertedOrigins = new Set<string>();

/**
 * Idempotently injects dns-prefetch and preconnect links for a single origin
 */
export function preconnectOrigin(rawOrigin: string): void {
  if (typeof document === 'undefined' || !rawOrigin) return;

  try {
    const url = new URL(rawOrigin.startsWith('http') ? rawOrigin : `https://${rawOrigin}`);
    const origin = url.origin;

    if (insertedOrigins.has(origin)) return;
    insertedOrigins.add(origin);

    // 1. DNS Prefetch
    const dnsLink = document.createElement('link');
    dnsLink.rel = 'dns-prefetch';
    dnsLink.href = origin;
    document.head.appendChild(dnsLink);

    // 2. Preconnect
    const connLink = document.createElement('link');
    connLink.rel = 'preconnect';
    connLink.href = origin;
    connLink.crossOrigin = 'anonymous';
    document.head.appendChild(connLink);
  } catch {
    // Ignore invalid origins or DOM injection errors
  }
}

/**
 * Pre-connects TCP/TLS sockets to the top 3 candidate origins idempotently
 */
export function preconnectTopProviders(topOrigins: string[] = TOP_THREE_ORIGINS): void {
  if (typeof document === 'undefined') return;
  topOrigins.forEach(origin => preconnectOrigin(origin));
}
