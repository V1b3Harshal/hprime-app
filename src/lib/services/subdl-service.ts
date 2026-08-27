import { Capacitor, CapacitorHttp } from '@capacitor/core'

const SUBDL_API_KEY = 'subdl_9k7-8qQwmUboTOGCZoKherPLiwKQIUstWIoW4SHUl_s'
const SUBDL_BASE_URL = 'https://api.subdl.com/api/v1/subtitles'

export interface SubtitleItem {
  url: string
  lang: string
  label: string
  source?: string
  format?: 'vtt' | 'srt'
}

export interface SubdlResponseItem {
  name: string
  release_name?: string
  lang: string
  language: string
  url: string
}

const LANGUAGE_MAP: Record<string, string> = {
  EN: 'English',
  HI: 'Hindi',
  ES: 'Spanish',
  AR: 'Arabic',
  FR: 'French',
  DE: 'German',
  JA: 'Japanese',
  KO: 'Korean',
  RU: 'Russian',
  PT: 'Portuguese',
  IT: 'Italian',
  TR: 'Turkish',
  ZH: 'Chinese',
  ID: 'Indonesian',
  TH: 'Thai',
  VI: 'Vietnamese',
  FA: 'Persian (Farsi)',
  SV: 'Swedish',
  NO: 'Norwegian',
  FI: 'Finnish',
  DA: 'Danish',
  NL: 'Dutch',
  PL: 'Polish',
  HE: 'Hebrew',
  EL: 'Greek',
  CS: 'Czech',
  HU: 'Hungarian',
  RO: 'Romanian',
  BN: 'Bengali',
  MS: 'Malay',
  TL: 'Filipino (Tagalog)',
  TA: 'Tamil',
  TE: 'Telugu',
  UK: 'Ukrainian',
  UR: 'Urdu',
  MR: 'Marathi',
  GU: 'Gujarati',
  KN: 'Kannada',
  ML: 'Malayalam',
  PA: 'Punjabi',
  SK: 'Slovak',
  SL: 'Slovenian',
  LV: 'Latvian',
  LT: 'Lithuanian'
}

const PRIORITY_ORDER = [
  'English',
  'Hindi',
  'Spanish',
  'French',
  'Arabic',
  'German',
  'Portuguese',
  'Russian',
  'Japanese',
  'Korean',
  'Italian',
  'Turkish',
  'Chinese'
]

// Caching helper to preserve SubDL 2,000 requests/day quota
const getCacheKey = (mediaType: 'movie' | 'tv', tmdbId: string | number, season = 1, episode = 1) => {
  return `subdl_v2:${mediaType}:${tmdbId}:${mediaType === 'tv' ? `${season}:${episode}` : 'movie'}`
}

export async function fetchSubdlSubtitles(params: {
  mediaType: 'movie' | 'tv'
  tmdbId: string | number
  season?: number
  episode?: number
}): Promise<SubtitleItem[]> {
  const cacheKey = getCacheKey(params.mediaType, params.tmdbId, params.season, params.episode)

  // 1. Check local persistent storage (7-day TTL)
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const cached = window.localStorage.getItem(cacheKey)
      if (cached) {
        const parsed = JSON.parse(cached)
        if (parsed.expiresAt && Date.now() < parsed.expiresAt && Array.isArray(parsed.items)) {
          console.log(`[SubDL] Cache hit (${parsed.items.length} tracks):`, cacheKey)
          return parsed.items
        }
      }
    }
  } catch (e) {
    console.warn('[SubDL] Cache read error:', e)
  }

  // 2. Fetch from SubDL API v1 with subs_per_page=50 for comprehensive language coverage
  try {
    let queryUrl = `${SUBDL_BASE_URL}?api_key=${SUBDL_API_KEY}&tmdb_id=${params.tmdbId}&type=${params.mediaType}&subs_per_page=50`
    if (params.mediaType === 'tv') {
      queryUrl += `&season_number=${params.season || 1}&episode_number=${params.episode || 1}`
    }

    const headers = {
      'User-Agent': 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Mobile Safari/537.36',
      'Accept': 'application/json',
    }

    let rawData: any = null
    if (Capacitor.isNativePlatform()) {
      const res = await CapacitorHttp.get({ url: queryUrl, headers })
      rawData = typeof res.data === 'string' ? JSON.parse(res.data) : res.data
    } else {
      const res = await fetch(queryUrl, { headers })
      rawData = await res.json()
    }

    if (!rawData || !rawData.status || !Array.isArray(rawData.subtitles)) {
      return []
    }

    const seenLabels = new Set<string>()
    const items: SubtitleItem[] = []

    for (const s of rawData.subtitles as SubdlResponseItem[]) {
      const rawCode = (s.language || s.lang || 'EN').toUpperCase()
      const label = LANGUAGE_MAP[rawCode] || s.lang || s.language || 'English'
      const langCode = rawCode.toLowerCase()

      if (seenLabels.has(label)) {
        continue
      }
      seenLabels.add(label)

      const relUrl = s.url || ''
      const downloadPath = relUrl.startsWith('/') ? relUrl : `/${relUrl}`
      // Attach authenticated API Key to download URL so SubDL allows downloading
      const fullUrl = `https://dl.subdl.com${downloadPath}?api_key=${SUBDL_API_KEY}`

      items.push({
        url: fullUrl,
        lang: langCode,
        label,
        source: 'subdl',
        format: 'srt'
      })
    }

    // Sort: Priority world languages first (English, Hindi, Spanish, etc.), then alphabetically
    items.sort((a, b) => {
      const idxA = PRIORITY_ORDER.indexOf(a.label)
      const idxB = PRIORITY_ORDER.indexOf(b.label)
      if (idxA !== -1 && idxB !== -1) return idxA - idxB
      if (idxA !== -1) return -1
      if (idxB !== -1) return 1
      return a.label.localeCompare(b.label)
    })

    // 3. Save to storage with 7-day expiration
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(cacheKey, JSON.stringify({
          items,
          expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000
        }))
      }
    } catch {}

    console.log(`[SubDL] Fetched & cached ${items.length} subtitle tracks for TMDB ID: ${params.tmdbId}`)
    return items
  } catch (err) {
    console.warn('[SubDL] API fetch error:', err)
    return []
  }
}
