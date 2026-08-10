/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Adaptive Provider Selection Engine - Provider Registry & Adapter System
 */

export interface MediaMetadata {
  tmdbId: number;
  type: 'movie' | 'tv';
  season?: number;
  episode?: number;
  title?: string;
  language?: string;
  genreIds?: number[];
  releaseYear?: number;
}

export interface ProviderCapabilities {
  languages: string[];
  hasSubtitles: boolean;
  contentTypes: ('movie' | 'tv')[];
  maxQuality: '4K' | '1080p' | '720p';
  supportsTelemetry: boolean;
  supportsReadySignal: boolean;
  supportsProgressSignal: boolean;
}

export interface ProviderAdapter {
  id: string;
  name: string;
  capabilities: ProviderCapabilities;
  buildUrl(media: MediaMetadata, progress?: number, cb?: number): string;
  supports(media: MediaMetadata): boolean;
}

export const PROVIDER_REGISTRY: ProviderAdapter[] = [
  {
    id: 'peachify',
    name: 'Peachify',
    capabilities: {
      languages: ['en', 'hi', 'es', 'ja'],
      hasSubtitles: true,
      contentTypes: ['movie', 'tv'],
      maxQuality: '1080p',
      supportsTelemetry: true,
      supportsReadySignal: true,
      supportsProgressSignal: true,
    },
    supports: () => true,
    buildUrl: (media, progress = 0, cb = Date.now()) => {
      const isTv = media.type === 'tv';
      const s = media.season || 1;
      const e = media.episode || 1;
      const p = Math.floor(progress);
      const path = isTv ? `/embed/tv/${media.tmdbId}/${s}/${e}` : `/embed/movie/${media.tmdbId}`;
      let url = `https://peachify.top${path}?cb=${cb}&autoPlay=true&accent=e50914&cast=hide&pip=hide`;
      if (p > 0) url += `&startAt=${p}&progress=${p}`;
      return url;
    },
  },
  {
    id: 'screenscape',
    name: 'ScreenScape',
    capabilities: {
      languages: ['en', 'hi'],
      hasSubtitles: true,
      contentTypes: ['movie', 'tv'],
      maxQuality: '1080p',
      supportsTelemetry: true,
      supportsReadySignal: true,
      supportsProgressSignal: true,
    },
    supports: () => true,
    buildUrl: (media, progress = 0, cb = Date.now()) => {
      const isTv = media.type === 'tv';
      const s = media.season || 1;
      const e = media.episode || 1;
      const p = Math.floor(progress);
      const path = isTv ? `/embed/tv/${media.tmdbId}/${s}/${e}` : `/embed/movie/${media.tmdbId}`;
      let url = `https://screenscape.me${path}?cb=${cb}&autoPlay=true&accent=e50914`;
      if (p > 0) url += `&startAt=${p}`;
      return url;
    },
  },
  {
    id: 'vidlink',
    name: 'VidLink',
    capabilities: {
      languages: ['en'],
      hasSubtitles: true,
      contentTypes: ['movie', 'tv'],
      maxQuality: '1080p',
      supportsTelemetry: true,
      supportsReadySignal: true,
      supportsProgressSignal: true,
    },
    supports: () => true,
    buildUrl: (media, progress = 0, cb = Date.now()) => {
      const isTv = media.type === 'tv';
      const s = media.season || 1;
      const e = media.episode || 1;
      const p = Math.floor(progress);
      const path = isTv ? `/tv/${media.tmdbId}/${s}/${e}` : `/movie/${media.tmdbId}`;
      let url = `https://vidlink.pro${path}?cb=${cb}&autoplay=true&primaryColor=e50914&player=jw`;
      if (p > 0) url += `&startAt=${p}`;
      return url;
    },
  },
  {
    id: 'vidsrc',
    name: 'VidSrc',
    capabilities: {
      languages: ['en'],
      hasSubtitles: true,
      contentTypes: ['movie', 'tv'],
      maxQuality: '1080p',
      supportsTelemetry: false,
      supportsReadySignal: false,
      supportsProgressSignal: false,
    },
    supports: () => true,
    buildUrl: (media, _progress = 0, cb = Date.now()) => {
      const isTv = media.type === 'tv';
      const s = media.season || 1;
      const e = media.episode || 1;
      const path = isTv ? `/embed/tv/${media.tmdbId}/${s}/${e}` : `/embed/movie/${media.tmdbId}`;
      return `https://vidsrc-embed.ru${path}?cb=${cb}&autoplay=1`;
    },
  },
  {
    id: 'cinesrc',
    name: 'CineSrc',
    capabilities: {
      languages: ['en'],
      hasSubtitles: true,
      contentTypes: ['movie', 'tv'],
      maxQuality: '1080p',
      supportsTelemetry: true,
      supportsReadySignal: true,
      supportsProgressSignal: true,
    },
    supports: () => true,
    buildUrl: (media, _progress = 0, cb = Date.now()) => {
      const isTv = media.type === 'tv';
      const s = media.season || 1;
      const e = media.episode || 1;
      const path = isTv ? `/embed/tv/${media.tmdbId}/${s}/${e}` : `/embed/movie/${media.tmdbId}`;
      return `https://cinesrc.st${path}?cb=${cb}&autoplay=1`;
    },
  },
  {
    id: 'videasy',
    name: 'Videasy',
    capabilities: {
      languages: ['en', 'hi'],
      hasSubtitles: true,
      contentTypes: ['movie', 'tv'],
      maxQuality: '1080p',
      supportsTelemetry: true,
      supportsReadySignal: true,
      supportsProgressSignal: true,
    },
    supports: () => true,
    buildUrl: (media, _progress = 0, cb = Date.now()) => {
      const isTv = media.type === 'tv';
      const s = media.season || 1;
      const e = media.episode || 1;
      const path = isTv ? `/tv/${media.tmdbId}/${s}/${e}` : `/movie/${media.tmdbId}`;
      return `https://player.videasy.net${path}?cb=${cb}&autoplay=1`;
    },
  },
];

export function getAdapter(providerId: string): ProviderAdapter | undefined {
  const norm = (providerId || '').toLowerCase();
  return PROVIDER_REGISTRY.find(p => norm.includes(p.id));
}
