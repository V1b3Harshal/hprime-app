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
  isDirectHls?: boolean;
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
    id: 'mapple',
    name: 'Mapple',
    capabilities: {
      languages: ['en'],
      hasSubtitles: true,
      contentTypes: ['movie', 'tv'],
      maxQuality: '4K',
      supportsTelemetry: true,
      supportsReadySignal: true,
      supportsProgressSignal: true,
      isDirectHls: true,
    },
    supports: () => true,
    buildUrl: () => 'mapple-stream',
  },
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
    id: '2embed',
    name: '2Embed Cinema',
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
    buildUrl: (media, _progress = 0, _cb = Date.now()) => {
      const isTv = media.type === 'tv';
      const s = media.season || 1;
      const e = media.episode || 1;
      return isTv
        ? `https://www.2embed.cc/embedtv/${media.tmdbId}&s=${s}&e=${e}`
        : `https://www.2embed.cc/embed/${media.tmdbId}`;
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
      const path = isTv ? `/tv/${media.tmdbId}/${s}/${e}` : `/movie/${media.tmdbId}`;
      return `https://player.videasy.to${path}?cb=${cb}&autoplay=1`;
    },
  },
  {
    id: 'autoembed',
    name: 'AutoEmbed Prime',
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
      const path = isTv ? `/tv/tmdb/${media.tmdbId}-${s}-${e}` : `/movie/tmdb/${media.tmdbId}`;
      return `https://autoembed.co${path}?cb=${cb}`;
    },
  },
  {
    id: '111movies',
    name: '111Movies Direct',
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
      const path = isTv ? `/tv/${media.tmdbId}/${s}/${e}` : `/movie/${media.tmdbId}`;
      return `https://111movies.net${path}?cb=${cb}&autoplay=1&muted=0`;
    },
  },
  {
    id: 'embedmaster',
    name: 'EmbedMaster',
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
      const path = isTv ? `/tv/${media.tmdbId}/${s}/${e}` : `/movie/${media.tmdbId}`;
      return `https://embedmaster.link${path}?cb=${cb}`;
    },
  },
  {
    id: 'vidking',
    name: 'VidKing Cinema',
    capabilities: {
      languages: ['en', 'hi', 'es'],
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
      return `https://vidking.net${path}?cb=${cb}&autoPlay=true&primaryColor=e50914`;
    },
  },
  {
    id: 'vixsrc',
    name: 'VixSrc Stream',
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
      const path = isTv ? `/tv/${media.tmdbId}/${s}/${e}` : `/movie/${media.tmdbId}`;
      return `https://vixsrc.to${path}?cb=${cb}`;
    },
  },
  {
    id: 'vidnest',
    name: 'VidNest Mirror',
    capabilities: {
      languages: ['en', 'es'],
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
      return `https://vidnest.fun${path}?cb=${cb}`;
    },
  },
  {
    id: 'vidzee',
    name: 'VidZee Dual',
    capabilities: {
      languages: ['en', 'hi', 'ja'],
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
      return `https://player.vidzee.wtf${path}?cb=${cb}&autoplay=1`;
    },
  },
  {
    id: 'smashystream',
    name: 'SmashyStream',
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
      const path = isTv ? `/tv/${media.tmdbId}/${s}/${e}` : `/movie/${media.tmdbId}`;
      return `https://player.smashystream.xyz${path}?cb=${cb}`;
    },
  },
  {
    id: 'vidlove',
    name: 'VidLove Fast',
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
      return `https://player.vidlove.cc${path}?cb=${cb}`;
    },
  },
];

export function getAdapter(providerId: string): ProviderAdapter | undefined {
  const norm = (providerId || '').toLowerCase();
  return PROVIDER_REGISTRY.find(p => norm.includes(p.id));
}
