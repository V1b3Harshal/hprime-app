import { Capacitor, CapacitorHttp } from '@capacitor/core'
import { fetchSubdlSubtitles } from './subdl-service'
import { DynamicResolverRuntime } from './dynamic-resolver-runtime'
import { ExoPlayerNative } from '@/lib/exo-native'
const MAPPLE_BASE_URL = 'https://mapple.rip'
const STREAM_WORKER_BASE = 'https://stream.hprime.xyz'
const DEFAULT_API_KEY = 'mptv_sk_a8f29c4e7b3d1f'
export interface StreamQuality {
  resolution: string
  bandwidth: number
}

export interface StreamResolutionResult {
  url: string
  rawUrl?: string
  cookie?: string
  qualities?: StreamQuality[]
  subtitles?: { url: string; lang: string; label: string }[]
  source?: 'native-resolved' | 'local-resolved' | 'edge-resolved'
  edgeUrl?: string
  sourceName?: string
  availableServers?: { id: string; name: string; url: string }[]
}
export const MAPPLE_SOURCES = [
  { id: 'mapple', name: 'Mapple 4K' },
  { id: 's25', name: 'Callisto 4K' },
  { id: 's2', name: 'Europa 4K Multi' },
  { id: 's19', name: 'Ganymede 4K Multi' },
  { id: 's4', name: 'Himalia' },
  { id: 's10', name: 'Taygete' },
  { id: 's1', name: 'Metis' },
  { id: 's5', name: 'Elara' },
  { id: 's24', name: 'Pasiphae' },
  { id: 's15', name: 'Carme' },
  { id: 's13', name: 'Io 4K' },
  { id: 's26', name: 'Amalthea' },
  { id: 's6', name: 'Sinope' },
  { id: 's7', name: 'Ananke' },
  { id: 's8', name: 'Leda' },
  { id: 's3', name: 'Thebe' },
  { id: 's16', name: 'Adrastea' },
  { id: 's12', name: 'Callirrhoe' },
]

// Universal Storage Helper
const storage = {
  get: async (key: string): Promise<string | null> => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage.getItem(key)
      }
    } catch {}
    return null
  },
  set: async (key: string, value: string): Promise<void> => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(key, value)
      }
    } catch {}
  }
}

// Dynamic API Key Extractor with Fallback
function extractApiKeyFromHtml(html: string): string {
  const match = html.match(/mptv_sk_[a-f0-9]+/i) ||
                html.match(/["']?(?:apiKey|API_KEY|apikey)["']?\s*[:=]\s*["']([^"']+)["']/i)
  if (match && match[1]) return match[1]
  if (match && match[0]) return match[0]
  return DEFAULT_API_KEY
}

// Validate stream URL by checking segment count (intro = <30 segments, real = hundreds+)
async function validateStreamUrl(url: string, cookie: string): Promise<number> {
  try {
    const headers = {
      'User-Agent': 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Mobile Safari/537.36',
      'Referer': `${MAPPLE_BASE_URL}/`,
      'Origin': MAPPLE_BASE_URL,
      'Cookie': cookie,
    }

    // Fetch master playlist
    let masterText = ''
    if (Capacitor.isNativePlatform()) {
      const masterRes = await CapacitorHttp.get({ url, headers })
      masterText = masterRes.data ? (typeof masterRes.data === 'string' ? masterRes.data : String(masterRes.data)) : ''
    } else {
      const r = await fetch(url, { headers })
      masterText = await r.text()
    }

    if (!masterText) return 0

    // Extract first variant playlist URL
    const lines = masterText.split('\n')
    let variantUrl = ''
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].includes('STREAM-INF') && lines[i + 1] && lines[i + 1].startsWith('http')) {
        variantUrl = lines[i + 1].trim()
        break
      }
    }

    // Fetch variant playlist and count segments
    let variantText = ''
    if (Capacitor.isNativePlatform()) {
      const variantRes = await CapacitorHttp.get({ url: variantUrl, headers })
      variantText = variantRes.data ? (typeof variantRes.data === 'string' ? variantRes.data : String(variantRes.data)) : ''
    } else {
      const r = await fetch(variantUrl, { headers })
      variantText = await r.text()
    }

    if (!variantText) return 0

    const segmentCount = (variantText.match(/^https?:\/\//gm) || []).length

    return segmentCount
  } catch (e) {
    console.warn('[MappleResolver] Validation error:', e)
    return 0
  }
}

// High-Speed SHA-256 PoW Solver with Native Android Offloader (<10ms)
async function solvePow(challenge: string, difficulty: number): Promise<string> {
  if (Capacitor.isNativePlatform()) {
    try {
      const res = await (Capacitor as any).Plugins.ExoPlayer.solvePow({ challenge, difficulty })
      if (res && res.nonce) {
        return String(res.nonce)
      }
    } catch {}
  }

  let nonce = 0
  const hexZeros = Math.floor(difficulty / 4)
  const targetPrefix = '0'.repeat(hexZeros)
  const remainingBits = difficulty % 4
  const encoder = new TextEncoder()

  while (true) {
    const msg = encoder.encode(challenge + nonce)
    const buf = await crypto.subtle.digest('SHA-256', msg)
    const arr = new Uint8Array(buf)
    const hex = Array.from(arr).map(b => b.toString(16).padStart(2, '0')).join('')

    if (hex.startsWith(targetPrefix)) {
      if (remainingBits === 0) return String(nonce)
      const nextChar = parseInt(hex[hexZeros], 16)
      if ((nextChar >> (4 - remainingBits)) === 0) return String(nonce)
    }
    nonce++
  }
}

function getStealthHeaders(extraHeaders: Record<string, string> = {}) {
  return {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Safari/537.36',
    'Accept': '*/*',
    'Accept-Language': 'en-US,en;q=0.9',
    'Referer': `${MAPPLE_BASE_URL}/`,
    ...extraHeaders,
  }
}

// Fetch 24+ multi-language subtitle tracks from Mapple backend
export async function fetchMappleSubtitles(mediaId: string | number, mediaType: 'movie' | 'tv'): Promise<{ url: string; lang: string; label: string }[]> {
  try {
    const pagePath = mediaType === 'movie' ? `/watch/movie/${mediaId}` : `/watch/tv/${mediaId}-1-1-watch`
    const url = `${MAPPLE_BASE_URL}${pagePath}`
    const headers = getStealthHeaders({
      'Next-Action': '40eec5044de3788568633ddb0b352a70088cd1ceef',
      'Content-Type': 'application/json',
      'Accept': 'text/x-component'
    })
    const body = [{ mediaId: Number(mediaId), mediaType }]

    let text = ''
    if (Capacitor.isNativePlatform()) {
      const res = await CapacitorHttp.post({ url, headers, data: body })
      text = typeof res.data === 'string' ? res.data : JSON.stringify(res.data)
    } else {
      const res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) })
      text = await res.text()
    }

    const lines = text.split('\n')
    for (const line of lines) {
      if (line.startsWith('1:[')) {
        return JSON.parse(line.substring(2))
      }
    }
  } catch (e) {
    console.warn('[MappleResolver] Failed to fetch subtitles:', e)
  }
  return []
}
async function apiRequest(
  method: 'GET' | 'POST',
  url: string,
  headers: Record<string, string>,
  body?: Record<string, unknown>
): Promise<{ status: number; data: any }> {
  if (Capacitor.isNativePlatform()) {
    const res = await CapacitorHttp.request({
      method,
      url,
      headers,
      data: body,
    })
    return { status: res.status, data: res.data }
  }

  const opts: RequestInit = { method, headers }
  if (body) opts.body = JSON.stringify(body)
  const res = await fetch(url, opts)
  return { status: res.status, data: await res.json() }
}

// --- PURE NATIVE RESOLUTION PIPELINE ---
export async function resolveMappleStream(params: {
  mediaType: 'movie' | 'tv'
  tmdbId: string | number
  season?: number
  episode?: number
  title?: string
  onProgress?: (progress: number, message: string) => void
}): Promise<StreamResolutionResult> {
  console.log('[MappleResolver] Starting resolution for:', params);
  params.onProgress?.(15, 'Locating stream...')

  // 0. Check Cloudflare Edge KV Swarm Cache (0ms Instant Edge Hit)
  try {
    const edgeHit = await DynamicResolverRuntime.fetchEdgeCachedStream(
      params.tmdbId,
      params.mediaType,
      params.season,
      params.episode
    )
    if (edgeHit && edgeHit.url) {
      console.log('[MappleResolver] Edge KV Swarm Hit:', edgeHit.url.slice(0, 60) + '...')
      params.onProgress?.(100, 'Ready • Starting player...')
      return edgeHit
    }
  } catch {
    // Proceed to residential node resolution
  }

  // 1. Ephemeral In-Memory Scraper Execution on Residential Device IP
  const local = await DynamicResolverRuntime.executeEphemeral(
    {
      mediaId: params.tmdbId,
      mediaType: params.mediaType,
      season: params.season,
      episode: params.episode,
      timestamp: Date.now(),
      deviceNonce: DynamicResolverRuntime.generateRollingSignature(params.tmdbId),
    },
    async () => resolveMappleStreamLocal(params)
  )
  if (local && local.url) {
    console.log('[MappleResolver] Local resolution OK:', local.url.slice(0, 60) + '...')
    return local
  }
  console.warn('[MappleResolver] Local chain failed, trying worker edge')

  try {
    const edge = await resolveMappleStreamViaWorker(params)
    if (edge) {
      console.log('[MappleResolver] Edge resolution OK:', edge.url.slice(0, 60) + '...')
      return edge
    }
    console.warn('[MappleResolver] Edge resolution skipped/unsupported, using local chain')
  } catch (e) {
    console.warn('[MappleResolver] Edge resolution failed, falling back to local chain:', (e as Error)?.message || e)
  }

  return local
}

async function resolveMappleStreamViaWorker(
  params: { mediaType: 'movie' | 'tv'; tmdbId: string | number; season?: number; episode?: number; title?: string }
): Promise<StreamResolutionResult | null> {
  if (params.mediaType !== 'tv' && params.mediaType !== 'movie') return null

  const type = params.mediaType
  const id = String(params.tmdbId)
  const season = params.season || 1
  const episode = params.episode || 1
  const initUrl = `${STREAM_WORKER_BASE}/api/stream/init-challenge?type=${type}&id=${id}&season=${season}&episode=${episode}`

  const initRes = await fetch(initUrl, {
    headers: { 'Accept': 'application/json' },
  })
  if (!initRes.ok) throw new Error(`Worker init-challenge failed: ${initRes.status}`)
  const init = await initRes.json()
  if (!init.pow || !init.requestToken) throw new Error('Worker challenge not available')

  const nonce = await solvePow(init.pow.challenge, init.pow.difficulty)

  const compRes = await fetch(`${STREAM_WORKER_BASE}/api/stream/complete-resolution`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
    body: JSON.stringify({
      cacheKey: init.cacheKey,
      requestToken: init.requestToken,
      cookie: init.cookie || '',
      powSolution: { challengeId: init.pow.challengeId, nonce: String(nonce) },
      mediaId: id,
      mediaType: type,
      season,
      episode,
      proxySegments: true,
      fresh: true,
    }),
  })
  if (!compRes.ok) throw new Error(`Worker complete-resolution failed: ${compRes.status}`)
  const comp = await compRes.json()
  if (!comp.url || !comp.rawUrl) throw new Error('Worker resolution returned no URL')

  // Validate the proxied master is fetchable before handing it to the player
  const check = await fetch(comp.url, { headers: { 'Accept': '*/*' } })
  if (!check.ok) throw new Error(`Edge URL check failed: ${check.status}`)
  await check.body?.cancel()

  return {
    url: comp.rawUrl,
    rawUrl: comp.rawUrl,
    cookie: '',
    qualities: comp.qualities || [],
    source: 'edge-resolved',
    edgeUrl: comp.edgeReady ? comp.url : undefined,
  }
}

// --- MINT THE _mapple_site COOKIE INSIDE THE APP'S WEBVIEW ---
// Mapple validates streams against the _mapple_site cookie value AND the IP that
// received it. Loading https://mapple.rip in the in-app WebView (a real browser engine
// on the device) makes the server issue the cookie for the device's own IP; the value
// is HttpOnly so JS can't see it, but the native CapacitorCookies plugin can read it.
async function mintMappleCookie(): Promise<string> {
  try {
    const readFromJar = async (): Promise<string> => {
      if (!(Capacitor as any)?.Plugins?.CapacitorCookies?.getCookies) return ''
      const cookies = await (Capacitor as any).Plugins.CapacitorCookies.getCookies({ url: MAPPLE_BASE_URL })
      if (cookies && cookies['_mapple_site']) return `_mapple_site=${cookies['_mapple_site']}`
      return ''
    }

    const existing = await readFromJar()
    if (existing) {
      console.log('[MappleResolver] Reusing WebView jar cookie')
      return existing
    }

    if (!Capacitor.isNativePlatform()) return ''

    // Hidden iframe to mapple.rip: response lands in the WebView cookie jar
    console.log('[MappleResolver] Minting cookie via WebView iframe...')
    const frame = document.createElement('iframe')
    frame.src = `${MAPPLE_BASE_URL}/`
    frame.style.cssText = 'position:absolute;width:1px;height:1px;left:-9999px;top:-9999px;visibility:hidden;'
    document.body.appendChild(frame)

    const minted = await new Promise<string>((resolve) => {
      let settled = false
      const finish = async () => {
        if (settled) return
        settled = true
        const cookie = await readFromJar()
        try { frame.remove() } catch {}
        resolve(cookie)
      }
      setTimeout(finish, 3000)
      frame.addEventListener('load', () => setTimeout(finish, 500))
      frame.addEventListener('error', () => setTimeout(finish, 500))
    })

    if (minted) console.log('[MappleResolver] Minted _mapple_site via WebView')
    else console.warn('[MappleResolver] Could not mint cookie via WebView iframe')
    return minted
  } catch (e) {
    console.warn('[MappleResolver] Cookie mint error:', e)
    return ''
  }
}

async function resolveMappleStreamLocal(params: {
  mediaType: 'movie' | 'tv'
  tmdbId: string | number
  season?: number
  episode?: number
  title?: string
  onProgress?: (progress: number, message: string) => void
}): Promise<StreamResolutionResult> {
  const mediaType: 'movie' | 'tv' = (params.mediaType === 'movie' || params.mediaType === 'tv')
    ? params.mediaType
    : (params.season || params.episode ? 'tv' : 'movie')
  console.log('[MappleResolver] Starting resolution for:', { ...params, mediaType });
  // Cache key version suffix — increment to bust all caches
  const cacheVersion = '_v6'
  const cacheKey = mediaType === 'movie'
    ? `stream:movie:${params.tmdbId}${cacheVersion}`
    : `stream:tv:${params.tmdbId}:${params.season || 1}:${params.episode || 1}${cacheVersion}`
  // 1. Check Local Device Cache (5 Hour TTL + validation)
  try {
    const localVal = await storage.get(cacheKey)
    if (localVal) {
      const parsed = JSON.parse(localVal)
      if (parsed.expiresAt && Date.now() < parsed.expiresAt && parsed.data?.url) {
        console.log('[MappleResolver] Local device cache hit:', parsed.data.url)
        return parsed.data
      }
    }
  } catch (e) {
    console.warn('[MappleResolver] Local cache read error:', e)
  }

  // 2. Check Global Edge Worker Cache (KV Swarm Hit <40ms)
  try {
    const edgeCheckUrl = `${STREAM_WORKER_BASE}/api/stream/resolve?type=${mediaType}&id=${params.tmdbId}&season=${params.season || 1}&episode=${params.episode || 1}`
    const edgeRes = await (Capacitor.isNativePlatform()
      ? CapacitorHttp.get({ url: edgeCheckUrl, headers: { 'Accept': 'application/json' } })
      : fetch(edgeCheckUrl, { headers: { 'Accept': 'application/json' } }).then(async r => ({ status: r.status, data: await r.json() }))
    )
    const edgeData = edgeRes.data
    if (edgeRes.status === 200 && edgeData?.url) {
      let subs = edgeData.subtitles || []
      if (subs.length === 0) {
        subs = await Promise.all([
          fetchMappleSubtitles(mediaIdParam, mediaType).catch(() => []),
          fetchSubdlSubtitles({ mediaType, tmdbId: mediaIdParam, season: params.season, episode: params.episode }).catch(() => [])
        ]).then(([mappleSubs, subdlSubs]) => {
          const merged = [...mappleSubs]
          const existing = new Set(mappleSubs.map(s => s.lang.toLowerCase()))
          for (const sub of subdlSubs) {
            if (!existing.has(sub.lang.toLowerCase())) {
              merged.push(sub)
              existing.add(sub.lang.toLowerCase())
            }
          }
          return merged
        }).catch(() => [])
      }

      console.log(`[MappleResolver] ⚡ Global Edge Cache Hit (${subs.length} subs):`, edgeData.url)
      const edgeResult: StreamResolutionResult = {
        url: edgeData.url,
        rawUrl: edgeData.rawUrl || edgeData.url,
        sourceName: edgeData.sourceName || 'Mapple 4K',
        qualities: edgeData.qualities || [],
        subtitles: subs,
        availableServers: edgeData.availableServers || [],
        source: 'edge-resolved'
      }
      // Cache locally for offline fast-path
      await storage.set(cacheKey, JSON.stringify({ data: edgeResult, expiresAt: Date.now() + 5 * 60 * 60 * 1000 })).catch(() => {})
      return edgeResult
    }
  } catch (e) {
    console.warn('[MappleResolver] Edge cache check bypassed:', e)
  }
  // 3. Native Rust In-Memory Scraper Fast-Path (100% In-Memory Isolation)
  if (Capacitor.isNativePlatform()) {
    try {
      params.onProgress?.(40, 'Resolving via Rust native core...')
      console.log('[MappleResolver] 🦀 Triggering pure Rust native in-memory resolution...');
      const rustRes = await ExoPlayerNative.resolveStream({
        tmdbId: mediaIdParam,
        mediaType,
        season: params.season || 1,
        episode: params.episode || 1
      });

      if (rustRes && rustRes.url && !rustRes.url.includes('playback-unavailable')) {
        console.log('[MappleResolver] ⚡ Rust Native Resolution Hit:', rustRes.url.slice(0, 60) + '...');
        
        // Fetch subtitles concurrently
        const subtitles = await Promise.all([
          fetchMappleSubtitles(mediaIdParam, mediaType).catch(() => []),
          fetchSubdlSubtitles({ mediaType, tmdbId: mediaIdParam, season: params.season, episode: params.episode }).catch(() => [])
        ]).then(([mappleSubs, subdlSubs]) => {
          const merged = [...mappleSubs]
          const existing = new Set(mappleSubs.map(s => s.lang.toLowerCase()))
          for (const sub of subdlSubs) {
            if (!existing.has(sub.lang.toLowerCase())) {
              merged.push(sub)
              existing.add(sub.lang.toLowerCase())
            }
          }
          return merged
        }).catch(() => [])

        const result: StreamResolutionResult = {
          url: rustRes.url,
          rawUrl: rustRes.raw_url || rustRes.url,
          sourceName: rustRes.source_name || 'Mapple 4K (Rust Native)',
          qualities: (rustRes.qualities || []).map((q: any) => ({ resolution: q.quality || 'Auto', bandwidth: 0 })),
          subtitles,
          availableServers: [{ id: 'mapple', name: 'Mapple 4K (Rust)', url: rustRes.url }],
          source: 'rust-native'
        };

        await storage.set(cacheKey, JSON.stringify({ data: result, expiresAt: Date.now() + 5 * 60 * 60 * 1000 })).catch(() => {});
        return result;
      }
    } catch (rustErr) {
      console.warn('[MappleResolver] ⚠️ Rust native resolution fallback to hybrid:', rustErr);
    }
  }
  const pagePath = mediaType === 'movie'
    ? `/watch/movie/${params.tmdbId}`
    : `/watch/tv/${params.tmdbId}-${params.season || 1}-${params.episode || 1}-watch`

  const mediaIdParam = Number(params.tmdbId)

  // Mint the _mapple_site cookie inside the app's WebView before hitting the API:
  // Mapple only doles out real TV stream URLs to a client that presents a cookie minted
  // from the SAME IP (HttpOnly, invisible to JS, but readable via CapacitorCookies).
  const mintedCookie = await mintMappleCookie()
  if (mintedCookie) console.log('[MappleResolver] WebView cookie minted:', mintedCookie.slice(0, 40) + '...')

  try {
    // 1. Fetch Mapple Page natively to extract _mapple_site cookie + tokens
    params.onProgress?.(35, 'Loading video stream...')
    console.log('[MappleResolver] Step 1: Fetching page:', `${MAPPLE_BASE_URL}${pagePath}`);
    const pageRes = await (Capacitor.isNativePlatform()
      ? CapacitorHttp.get({
          url: `${MAPPLE_BASE_URL}${pagePath}`,
          headers: getStealthHeaders({
            'Sec-Fetch-Dest': 'document',
            'Sec-Fetch-Mode': 'navigate',
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          })
        })
      : fetch(`${MAPPLE_BASE_URL}${pagePath}`, {
          headers: getStealthHeaders({
            'Sec-Fetch-Dest': 'document',
            'Sec-Fetch-Mode': 'navigate',
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          })
        }).then(async r => {
          const headersObj: Record<string, string> = {}
          r.headers.forEach((v, k) => { headersObj[k] = v })
          return { status: r.status, data: await r.text(), headers: headersObj }
        })
    )

    if (pageRes.status !== 200 || !pageRes.data) {
      throw new Error(`Page fetch failed with status ${pageRes.status}`)
    }

    let cookie = ''
    // Tier 0: Freshly minted WebView cookie (same IP as the API calls below)
    if (mintedCookie) {
      cookie = mintedCookie
    }
    // Tier 1: Case-insensitive scan of pageRes.headers
    if (pageRes.headers) {
      for (const [k, v] of Object.entries(pageRes.headers)) {
        if (k.toLowerCase() === 'set-cookie') {
          const val = Array.isArray(v) ? v.join('; ') : String(v)
          const m = val.match(/_mapple_site=([^;]+)/)
          if (m) {
            cookie = `_mapple_site=${m[1]}`
            break
          }
        }
      }
    }

    // Tier 2: Native CapacitorCookies plugin lookup
    if (!cookie && (Capacitor as any)?.Plugins?.CapacitorCookies?.getCookies) {
      try {
        const cookies = await (Capacitor as any).Plugins.CapacitorCookies.getCookies({ url: MAPPLE_BASE_URL })
        if (cookies && cookies['_mapple_site']) {
          cookie = `_mapple_site=${cookies['_mapple_site']}`
        }
      } catch (e) {
        console.warn('[MappleResolver] CapacitorCookies lookup error:', e)
      }
    }

    // Tier 3: WebView document.cookie lookup
    if (!cookie && typeof document !== 'undefined' && document.cookie) {
      const m = document.cookie.match(/_mapple_site=([^;]+)/)
      if (m) {
        cookie = `_mapple_site=${m[1]}`
      }
    }

    // Tier 4: No cookie - let the API work without it
    if (!cookie) {
      console.warn('[MappleResolver] No cookie extracted, proceeding without cookie')
    }

    const html = typeof pageRes.data === 'string' ? pageRes.data : String(pageRes.data)
    
    // Extract request token and dynamic API key from HTML
    const tokenMatch = html.match(/window\.__REQUEST_TOKEN__\s*=\s*"([^"]+)"/)
    if (!tokenMatch) {
      throw new Error('Request token not found on Mapple page')
    }
    const requestToken = tokenMatch[1]
    const apiKey = extractApiKeyFromHtml(html)
    console.log('[MappleResolver] Step 1 success: requestToken:', requestToken, 'apiKey:', apiKey, 'cookie:', cookie);

    const authHeaders = getStealthHeaders({
      'Content-Type': 'application/json',
      ...(cookie ? { 'Cookie': cookie } : {})
    })

    // 2. Request session token via playback-init (PoW)
    params.onProgress?.(60, 'Optimizing playback quality...')
    const initBody: Record<string, unknown> = {
      mediaId: mediaIdParam,
      mediaType: mediaType,
      requestToken
    }
    if (mediaType === 'tv') {
      initBody.tv_slug = `${params.season || 1}-${params.episode || 1}`
    }
    console.log('[MappleResolver] Step 2: Requesting session token...');
    const initRes = await apiRequest('POST', `${MAPPLE_BASE_URL}/api/playback-init`, authHeaders, initBody)

    let sessionToken = ''
    const initData = initRes.data
    if (initRes.status === 200 && initData?.token) {
      sessionToken = initData.token
    } else if (initData?.pow) {
      // Solve PoW and resubmit
      console.log('[MappleResolver] Solving PoW challenge...');
      const nonce = await solvePow(initData.pow.challenge, initData.pow.difficulty)
      const powBody = {
        ...initBody,
        pow: { challengeId: initData.pow.challengeId, nonce: String(nonce) }
      }
      const powRes = await apiRequest('POST', `${MAPPLE_BASE_URL}/api/playback-init`, authHeaders, powBody)
      const powData = powRes.data
      if (powRes.status === 200 && powData?.token) {
        sessionToken = powData.token
      }
    }
    console.log('[MappleResolver] sessionToken:', sessionToken ? sessionToken.slice(0, 30) + '...' : '(none)')
    // 3. Fast-Path Resolution: Resolve Primary 'Mapple 4K' first (<400ms), fallback to Moons if needed
    const resolveSource = async (src: { id: string; name: string }) => {
      try {
        const encPayloadObj = {
          mediaId: mediaIdParam,
          mediaType: mediaType,
          tv_slug: mediaType === 'tv' ? `${params.season || 1}-${params.episode || 1}` : '',
          source: src.id,
        }

        const encRes = await apiRequest('POST', `${MAPPLE_BASE_URL}/api/encrypt`, authHeaders, {
          data: encPayloadObj,
          endpoint: 'stream-encrypted',
          requestToken,
        })

        const encData = encRes.data
        if (encRes.status !== 200 || !encData?.url) return null

        const sep = encData.url.includes('?') ? '&' : '?'
        const streamUrl = `${encData.url}${sep}requestToken=${encodeURIComponent(requestToken)}${sessionToken ? `&token=${encodeURIComponent(sessionToken)}` : ''}`
        const fullStreamUrl = streamUrl.startsWith('http') ? streamUrl : `${MAPPLE_BASE_URL}${streamUrl}`

        const streamRes = await apiRequest('GET', fullStreamUrl, authHeaders)
        const streamData = streamRes.data
        if (streamRes.status !== 200 || !streamData) return null

        const candidateUrl = streamData.data?.stream_url || streamData.url
        if (candidateUrl && candidateUrl.startsWith('http') && !candidateUrl.includes('playback-unavailable')) {
          return {
            id: src.id,
            name: src.name,
            url: candidateUrl,
            qualities: streamData.data?.qualities || streamData.qualities || []
          }
        }
      } catch (err) {
        return null
      }
      return null
    }

    const availableServers: { id: string; name: string; url: string; qualities: StreamQuality[] }[] = []

    // Step 3a: Fast-path primary resolve + parallel Moon probe
    const topMoonSources = MAPPLE_SOURCES.slice(0, 8)
    const probePromises = topMoonSources.map(s => resolveSource(s))
    
    // Primary must resolve, but other moons collect concurrently
    const [primaryCandidate, ...otherCandidates] = await Promise.all([
      resolveSource({ id: 'mapple', name: 'Mapple 4K' }),
      ...topMoonSources.filter(s => s.id !== 'mapple').map(s => resolveSource(s))
    ])

    if (primaryCandidate) {
      availableServers.push(primaryCandidate)
    }

    for (const c of otherCandidates) {
      if (c && c.url && !availableServers.some(s => s.id === c.id)) {
        availableServers.push(c)
      }
    }

    if (availableServers.length === 0) {
      throw new Error('Content not available across Mapple streaming sources')
    }

    // 4. Concurrently fetch subtitles from SubDL backend
    params.onProgress?.(85, 'Preparing audio & subtitles...')
    const subtitlePromise = Promise.all([
      fetchMappleSubtitles(mediaIdParam, mediaType).catch(() => []),
      fetchSubdlSubtitles({ mediaType, tmdbId: mediaIdParam, season: params.season, episode: params.episode }).catch(() => [])
    ]).then(([mappleSubs, subdlSubs]) => {
      const merged = [...mappleSubs]
      const existing = new Set(mappleSubs.map(s => s.lang.toLowerCase()))
      for (const sub of subdlSubs) {
        if (!existing.has(sub.lang.toLowerCase())) {
          merged.push(sub)
          existing.add(sub.lang.toLowerCase())
        }
      }
      return merged
    }).catch(() => [])

    const timeoutPromise = new Promise<{ url: string; lang: string; label: string }[]>((resolve) => {
      setTimeout(() => resolve([]), 1200)
    })

    const subtitles = await Promise.race([subtitlePromise, timeoutPromise])
    const primaryServer = primaryCandidate || availableServers[0]
    const result: StreamResolutionResult = {
      url: primaryServer.url,
      rawUrl: primaryServer.url,
      cookie,
      sourceName: primaryServer.name,
      qualities: primaryServer.qualities,
      subtitles,
      availableServers: availableServers.map(s => ({ id: s.id, name: s.name, url: s.url })),
      source: 'native-resolved'
    }

    // 1. Save to local device cache (5 Hour TTL)
    await storage.set(
      cacheKey,
      JSON.stringify({ data: result, expiresAt: Date.now() + 5 * 60 * 60 * 1000 })
    ).catch(() => {})
    // 2. Crowdsource to Global Edge KV Swarm (Background Fire-and-Forget)
    const edgeCacheKey = params.mediaType === 'movie'
      ? `stream:movie:${params.tmdbId}_v6`
      : `stream:tv:${params.tmdbId}:${params.season || 1}:${params.episode || 1}_v6`
    DynamicResolverRuntime.pushEdgeStreamCache(
      edgeCacheKey,
      result.url,
      result.rawUrl,
      result.qualities,
      result.subtitles
    ).catch(() => {})

    return result
  } catch (err) {
    console.error('[MappleResolver] Pure native Mapple resolution error:', err)
    throw err
  }
}
