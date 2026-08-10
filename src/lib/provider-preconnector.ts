/**
 * Adaptive Provider Selection Engine - Stealth Targeted DNS/TLS Preconnector
 */

const PRECONNECT_ORIGINS = [
  'https://peachify.top',
  'https://screenscape.me',
  'https://vidlink.pro',
  'https://vidsrc-embed.ru',
  'https://cinesrc.st',
  'https://player.videasy.net',
];

/**
 * Pre-connects TCP/TLS sockets to the top 1-2 candidate origins when media detail modal mounts
 */
export function preconnectTopProviders(topOrigins: string[] = PRECONNECT_ORIGINS.slice(0, 2)): () => void {
  if (typeof document === 'undefined') return () => {};

  const createdLinks: HTMLLinkElement[] = [];

  topOrigins.forEach(origin => {
    try {
      // 1. DNS Prefetch
      const dnsLink = document.createElement('link');
      dnsLink.rel = 'dns-prefetch';
      dnsLink.href = origin;
      document.head.appendChild(dnsLink);
      createdLinks.push(dnsLink);

      // 2. Preconnect
      const connLink = document.createElement('link');
      connLink.rel = 'preconnect';
      connLink.href = origin;
      connLink.crossOrigin = 'anonymous';
      document.head.appendChild(connLink);
      createdLinks.push(connLink);
    } catch {
      // Ignore DOM injection errors gracefully
    }
  });

  // Return cleanup function to remove preconnect links when modal unmounts
  return () => {
    createdLinks.forEach(link => {
      try {
        if (link.parentNode) link.parentNode.removeChild(link);
      } catch {
        // Ignore
      }
    });
  };
}
