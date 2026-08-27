"use client"

import { useEffect, useRef, useState, useCallback } from "react"
import Hls from "hls.js"
import { Button } from "@/components/atoms/button"

interface NativeHlsPlayerProps {
  src: string
  cookie: string
  edgeUrl?: string
  poster?: string
  title?: string
  initialTime?: number
  onFatalError?: (reason: string) => void
  onPlaybackConfirmed?: () => void
}

interface QualityLevel {
  height: number
  bitrate: number
}

const QUALITY_PREF_KEY = 'hp-quality-pref'

function getQualityPref(): string | null {
  try {
    return window.localStorage.getItem(QUALITY_PREF_KEY)
  } catch {
    return null
  }
}

function setQualityPref(value: string) {
  try {
    window.localStorage.setItem(QUALITY_PREF_KEY, value)
  } catch {}
}

// heistotron CDN is not reachable via WebView fetch on all devices (selective DNS
// failure: only hprime.xyz-family hosts resolve in the WebView), so segments are loaded
// through CapacitorHttp (native OkHttp). To avoid the old stutter we use responseType
// 'blob' — the native side converts bytes to a Blob directly, so no huge base64 strings
// cross the JS bridge. The referer header is set explicitly (CDN gate).
function createCapacitorHttpBlobLoaderClass(cookie?: string) {
  return class CapacitorHttpBlobLoader extends Hls.DefaultConfig.loader {
    constructor(config: any) {
      super(config)
    }

    load(context: any, config: any, callbacks: any) {
      const isManifest = context.type === 'manifest' || context.type === 'level' ||
                         context.responseType === 'text' || context.url?.endsWith('.m3u8')
      const headers: Record<string, string> = {
        'Referer': 'https://mapple.rip/',
        'Origin': 'https://mapple.rip',
        ...(cookie ? { 'Cookie': cookie } : {}),
      }
      const doFetch = async () => {
        const { CapacitorHttp } = await import('@capacitor/core')
        return CapacitorHttp.get({
          url: context.url,
          headers,
          responseType: 'blob',
        })
      }
      const trequest = performance.now()
      const stats = this.stats as any
      stats.loading = { start: trequest, first: 0, end: 0 }
      doFetch().then(async (res) => {
        if (res.status !== 200 || !res.data) throw new Error(`HTTP ${res.status}`)
        stats.trequest = trequest
        stats.tfirst = performance.now()
        // Android CapacitorHttp returns the body as a base64 string for blob
        // responseType; the web fallback returns a real Blob. Handle both.
        let buffer: ArrayBuffer
        const d: any = res.data
        if (d instanceof Blob) {
          buffer = await d.arrayBuffer()
        } else if (typeof d === 'string') {
          const bin = atob(d)
          buffer = new Uint8Array(bin.length)
          for (let i = 0; i < bin.length; i++) buffer[i] = bin.charCodeAt(i)
        } else if (d && typeof d.base64 === 'string') {
          const bin = atob(d.base64)
          buffer = new Uint8Array(bin.length)
          for (let i = 0; i < bin.length; i++) buffer[i] = bin.charCodeAt(i)
        } else {
          throw new Error(`unexpected data type: ${typeof d}`)
        }
        stats.tload = performance.now()
        stats.loaded = buffer.byteLength
        stats.total = buffer.byteLength
        const data = isManifest ? new TextDecoder().decode(buffer) : buffer
        callbacks.onSuccess({ url: context.url, data }, stats, context)
      }).catch((err) => {
        console.warn('[NativeHlsPlayer] capacitor loader error:', String(err))
        callbacks.onError({ code: 0, text: String(err) }, context, {}, {})
      })
    }
  }
}

export function NativeHlsPlayer({ src, cookie, edgeUrl, poster, title, initialTime = 0, onFatalError, onPlaybackConfirmed }: NativeHlsPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const hlsRef = useRef<Hls | null>(null)
  const lastSrcRef = useRef<string>("")
  const [mode, setMode] = useState<'edge' | 'direct'>(edgeUrl ? 'edge' : 'direct')
  const retryCountRef = useRef(0)
  const mediaRecoveredRef = useRef(false)
  const initialTimeRef = useRef(initialTime)
  const didInitialSeekRef = useRef(false)
  const didConfirmRef = useRef(false)
  const wakeLockRef = useRef<any>(null)
  const lastVolumeRef = useRef(1)
  const [qualities, setQualities] = useState<QualityLevel[]>([])
  const [currentQuality, setCurrentQuality] = useState(-1)
  const [showQualityMenu, setShowQualityMenu] = useState(false)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [buffered, setBuffered] = useState(0)
  const [volume, setVolume] = useState(1)
  const [showVolumeSlider, setShowVolumeSlider] = useState(false)
  const [showControls, setShowControls] = useState(true)
  const [isLoaded, setIsLoaded] = useState(false)
  const controlsTimeout = useRef<ReturnType<typeof setTimeout> | null>(null)
  const onFatalErrorRef = useRef(onFatalError)
  const onPlaybackConfirmedRef = useRef(onPlaybackConfirmed)
  useEffect(() => { onFatalErrorRef.current = onFatalError })
  useEffect(() => { onPlaybackConfirmedRef.current = onPlaybackConfirmed })

  const acquireWakeLock = useCallback(async () => {
    try {
      const nav = navigator as any
      if (!nav.wakeLock?.request) return
      wakeLockRef.current = await nav.wakeLock.request('screen')
    } catch {}
  }, [])

  const releaseWakeLock = useCallback(async () => {
    try {
      await wakeLockRef.current?.release()
    } catch {}
    wakeLockRef.current = null
  }, [])

  const tryInitialSeek = useCallback(() => {
    const video = videoRef.current
    if (!video || didInitialSeekRef.current || !initialTimeRef.current) return
    const d = video.duration
    if (!d || isNaN(d)) return
    video.currentTime = Math.min(initialTimeRef.current, Math.max(0, d - 5))
    didInitialSeekRef.current = true
  }, [])

  useEffect(() => {
    initialTimeRef.current = initialTime
    didInitialSeekRef.current = false
    tryInitialSeek()
  }, [initialTime, tryInitialSeek])

  // Pick start level: manual pref (auto/highest-specific) or highest quality first
  const applyStartLevel = useCallback((hls: Hls, levels: any[]) => {
    if (!levels.length) return
    const pref = getQualityPref()
    let startIndex: number
    if (pref === null || pref === 'auto') {
      startIndex = levels.length - 1
    } else {
      const target = parseInt(pref, 10)
      let best = -1
      for (let i = 0; i < levels.length; i++) {
        if (levels[i].height >= target && (best === -1 || levels[i].height < levels[best].height)) best = i
      }
      startIndex = best === -1 ? levels.length - 1 : best
    }
    hls.startLevel = startIndex
    hls.nextLevel = startIndex
    setCurrentQuality(startIndex)
    console.log(`[NativeHlsPlayer] levels=${levels.length} startLevel=${startIndex} (${levels[startIndex]?.height}p, ${Math.round(levels[startIndex]?.bitrate / 1000)}kbps)`)
  }, [])

  // Initialize Hls.js
  useEffect(() => {
    const video = videoRef.current
    if (!video || !src) return

    // Prevent re-initialization if same src
    const activeUrl = mode === 'edge' && edgeUrl ? edgeUrl : src
    if (lastSrcRef.current === activeUrl && hlsRef.current) return
    lastSrcRef.current = activeUrl
    retryCountRef.current = 0
    mediaRecoveredRef.current = false
    didInitialSeekRef.current = false
    didConfirmRef.current = false

    if (hlsRef.current) {
      hlsRef.current.destroy()
      hlsRef.current = null
    }

    let hls: Hls | null = null

    if (Hls.isSupported()) {
      const hlsOpts: any = {
        autoStartLoad: true,
        maxBufferLength: 45,
        maxMaxBufferLength: 120,
        backBufferLength: 60,
        startFragPrefetch: true,
        enableWorker: true,
      }
      if (mode === 'direct') {
        // WebView cannot reach non-hprime hosts via fetch on this network (selective
        // DNS failure => net::ERR_FAILED), so segments go through CapacitorHttp (OkHttp),
        // which demonstrably works. responseType 'blob' keeps it fast: the previous
        // base64 string round trip per segment was the stutter.
        const LoaderClass = createCapacitorHttpBlobLoaderClass(cookie)
        hlsOpts.fLoader = LoaderClass
        hlsOpts.pLoader = LoaderClass
      }
      hls = new Hls(hlsOpts)
      console.log(`[NativeHlsPlayer] mode=${mode} src=${src.slice(0, 80)}`)

      const tryResolveFatal = (data: any) => {
        if (!hls || !data.fatal) return
        if (data.type === Hls.ErrorTypes.MEDIA_ERROR && !mediaRecoveredRef.current) {
          mediaRecoveredRef.current = true
          hls.recoverMediaError()
          return
        }
        if (data.type === Hls.ErrorTypes.NETWORK_ERROR && retryCountRef.current < 2) {
          retryCountRef.current++
          hls.startLoad()
          return
        }
        if (mode === 'edge' && edgeUrl) {
          console.warn('[NativeHlsPlayer] Edge proxy failed, falling back to direct+CORS mode')
          setMode('direct')
          return
        }
        onFatalErrorRef.current?.(data.details || data.type || 'Fatal stream error')
      }

      hls.loadSource(activeUrl)
      hls.attachMedia(video)
      hls.on(Hls.Events.MANIFEST_PARSED, (_event, data) => {
        setQualities(data.levels.map((l: any) => ({
          height: l.height,
          bitrate: l.bitrate,
        })))
        setIsLoaded(true)
        applyStartLevel(hls!, data.levels)
        tryInitialSeek()
        video.play().catch((err) => {
          if (err.name !== 'AbortError') console.warn('Playback play() notice:', err)
        })
      })
      hls.on(Hls.Events.LEVEL_SWITCHED, (_event, data) => {
        setCurrentQuality(data.level)
        const lvl = hls?.levels?.[data.level]
        console.log(`[NativeHlsPlayer] level switched -> ${data.level} (${lvl?.height}p, ${Math.round((lvl?.bitrate || 0) / 1000)}kbps)`)
      })
      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal) {
          console.error('[Hls.js Fatal Error]', JSON.stringify({
            type: data.type,
            details: data.details,
            fatal: data.fatal,
            status: data.networkDetails?.status,
            url: data.url ? String(data.url).slice(0, 100) : undefined,
            reason: data.reason,
          }))
          tryResolveFatal(data)
        } else {
          console.warn('[Hls.js non-fatal]', data?.type, String(data?.networkDetails?.status || ''))
        }
      })
      hlsRef.current = hls
    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = activeUrl
      video.addEventListener('loadedmetadata', () => {
        setIsLoaded(true)
        tryInitialSeek()
        video.play().catch(() => {})
      })
    }

    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy()
        hlsRef.current = null
        lastSrcRef.current = ""
      }
    }
  }, [src, edgeUrl, mode, cookie, applyStartLevel, tryInitialSeek])

  // Video event listeners + wake lock lifecycle
  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    const onTime = () => {
      setCurrentTime(video.currentTime)
      if (video.buffered.length > 0) {
        setBuffered(video.buffered.end(video.buffered.length - 1))
      }
    }
    const onDuration = () => {
      setDuration(video.duration || 0)
      tryInitialSeek()
    }
    const onPlay = () => { setIsPlaying(true); acquireWakeLock() }
    const onPause = () => { setIsPlaying(false); releaseWakeLock() }
    const onEnded = () => { setIsPlaying(false); releaseWakeLock() }
    const onPlaying = () => {
      if (didConfirmRef.current) return
      didConfirmRef.current = true
      onPlaybackConfirmedRef.current?.()
    }

    video.addEventListener('timeupdate', onTime)
    video.addEventListener('loadedmetadata', onDuration)
    video.addEventListener('play', onPlay)
    video.addEventListener('pause', onPause)
    video.addEventListener('ended', onEnded)
    video.addEventListener('playing', onPlaying)

    const onVisibility = () => {
      if (document.hidden) releaseWakeLock()
      else if (!video.paused) acquireWakeLock()
    }
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      video.removeEventListener('timeupdate', onTime)
      video.removeEventListener('loadedmetadata', onDuration)
      video.removeEventListener('play', onPlay)
      video.removeEventListener('pause', onPause)
      video.removeEventListener('ended', onEnded)
      video.removeEventListener('playing', onPlaying)
      document.removeEventListener('visibilitychange', onVisibility)
      releaseWakeLock()
    }
  }, [acquireWakeLock, releaseWakeLock, tryInitialSeek])

  // Native seek delta hookup (double-tap rewind/forward from parent overlay)
  useEffect(() => {
    const onSeekDelta = (e: Event) => {
      const delta = (e as CustomEvent).detail?.delta || 0
      const video = videoRef.current
      if (!video || !delta) return
      const d = video.duration || Infinity
      video.currentTime = Math.max(0, Math.min(d, video.currentTime + delta))
    }
    window.addEventListener('hprime-seek-delta', onSeekDelta)
    return () => window.removeEventListener('hprime-seek-delta', onSeekDelta)
  }, [])

  const selectQuality = (levelIndex: number) => {
    if (hlsRef.current) {
      hlsRef.current.nextLevel = levelIndex
      setCurrentQuality(levelIndex)
      setQualityPref(levelIndex === -1 ? 'auto' : String(qualities[levelIndex]?.height || ''))
    }
    setShowQualityMenu(false)
  }

  const togglePlay = () => {
    const video = videoRef.current
    if (!video) return
    if (video.paused) video.play()
    else video.pause()
  }

  const seek = (time: number) => {
    if (videoRef.current) videoRef.current.currentTime = time
  }

  const toggleMute = () => {
    const video = videoRef.current
    if (!video) return
    if (video.volume > 0) {
      lastVolumeRef.current = video.volume
      video.volume = 0
      setVolume(0)
    } else {
      video.volume = lastVolumeRef.current || 1
      setVolume(lastVolumeRef.current || 1)
    }
  }

  const changeVolume = (v: number) => {
    const video = videoRef.current
    if (!video) return
    video.volume = v
    setVolume(v)
    if (v > 0) lastVolumeRef.current = v
  }

  const formatTime = (s: number) => {
    if (!s || isNaN(s)) return '0:00'
    const h = Math.floor(s / 3600)
    const m = Math.floor((s % 3600) / 60)
    const sec = Math.floor(s % 60)
    if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`
    return `${m}:${sec.toString().padStart(2, '0')}`
  }

  const showControlsTemporarily = () => {
    setShowControls(true)
    if (controlsTimeout.current) clearTimeout(controlsTimeout.current)
    controlsTimeout.current = setTimeout(() => {
      if (isPlaying) setShowControls(false)
    }, 3000)
  }

  const qualityLabel = (q: QualityLevel) => {
    if (q.height >= 2160) return '4K'
    if (q.height >= 1080) return '1080p'
    if (q.height >= 720) return '720p'
    if (q.height >= 480) return '480p'
    return `${q.height}p`
  }

  return (
    <div className="relative w-full h-full bg-black" onMouseMove={showControlsTemporarily} onTouchStart={showControlsTemporarily}>
      <video ref={videoRef} className="w-full h-full object-contain" playsInline poster={poster} />

      {/* Loading indicator */}
      {!isLoaded && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/50">
          <div className="w-8 h-8 border-2 border-white/30 border-t-white rounded-full animate-spin" />
        </div>
      )}

      {/* Controls Overlay */}
      <div className={`absolute inset-0 pointer-events-none transition-opacity duration-300 ${showControls ? 'opacity-100' : 'opacity-0'}`}>
        {/* Top gradient */}
        <div className="absolute top-0 left-0 right-0 h-16 bg-gradient-to-b from-black/60 to-transparent" />

        {/* Bottom gradient */}
        <div className="absolute bottom-0 left-0 right-0 h-20 bg-gradient-to-t from-black/80 to-transparent" />

        {/* Title */}
        <div className="absolute top-3 left-4 right-16">
          <p className="text-white text-sm font-medium truncate drop-shadow">{title}</p>
        </div>

        {/* Center Play/Pause */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-auto" onClick={togglePlay}>
          {!isPlaying && isLoaded && (
            <div className="w-14 h-14 bg-black/50 backdrop-blur rounded-full flex items-center justify-center cursor-pointer hover:bg-black/70 transition">
              <svg className="w-7 h-7 text-white ml-1" fill="currentColor" viewBox="0 0 24 24">
                <path d="M8 5v14l11-7z" />
              </svg>
            </div>
          )}
        </div>

        {/* Bottom Controls */}
        {isLoaded && (
          <div className="absolute bottom-0 left-0 right-0 px-4 pb-3 pointer-events-auto space-y-2">
            {/* Progress Bar */}
            <div className="relative group cursor-pointer" onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect()
              const pct = (e.clientX - rect.left) / rect.width
              seek(pct * duration)
            }}>
              <div className="relative h-1 group-hover:h-2 bg-white/20 rounded-full transition-all">
                <div className="absolute top-0 left-0 h-full bg-white/30 rounded-full" style={{ width: `${(buffered / (duration || 1)) * 100}%` }} />
                <div className="absolute top-0 left-0 h-full bg-red-500 rounded-full" style={{ width: `${(currentTime / (duration || 1)) * 100}%` }} />
                <div className="absolute top-1/2 -translate-y-1/2 w-3 h-3 bg-red-500 rounded-full opacity-0 group-hover:opacity-100 transition-opacity" style={{ left: `${(currentTime / (duration || 1)) * 100}%`, marginLeft: '-6px' }} />
              </div>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={togglePlay}
                  className="text-white hover:text-red-400"
                >
                  {isPlaying ? (
                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" /></svg>
                  ) : (
                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>
                  )}
                </Button>
                <span className="text-white/80 text-xs tabular-nums">
                  {formatTime(currentTime)} / {formatTime(duration)}
                </span>
              </div>

              <div className="flex items-center gap-3">
                <div className="relative flex items-center">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => { toggleMute(); setShowVolumeSlider((v) => !v) }}
                    className="text-white hover:text-red-400"
                  >
                    {volume === 0 ? (
                      <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z" /></svg>
                    ) : (
                      <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z" /></svg>
                    )}
                  </Button>
                  {showVolumeSlider && (
                    <div className="absolute bottom-8 right-0 bg-gray-900/95 backdrop-blur rounded-lg border border-white/10 p-2 shadow-xl">
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={volume}
                        onChange={(e) => changeVolume(parseFloat(e.target.value))}
                        className="w-32 h-1.5 accent-red-500"
                        onClick={(e) => e.stopPropagation()}
                      />
                    </div>
                  )}
                </div>
                {qualities.length > 1 && (
                  <div className="relative">
                    <Button
                      variant="glass"
                      size="sm"
                      onClick={() => setShowQualityMenu(!showQualityMenu)}
                      className="text-white text-xs h-7 px-2 min-w-[70px]"
                    >
                      {currentQuality === -1 ? 'Auto' : qualityLabel(qualities[currentQuality])}
                    </Button>
                    {showQualityMenu && (
                      <div className="absolute bottom-8 right-0 bg-gray-900/95 backdrop-blur rounded-lg border border-white/10 overflow-hidden min-w-[110px] shadow-xl">
                        <button
                          onClick={() => selectQuality(-1)}
                          className={`w-full px-3 py-2 text-left text-xs hover:bg-red-500/20 transition ${currentQuality === -1 ? 'text-red-400 bg-red-500/10' : 'text-white'}`}
                        >
                          Auto
                        </button>
                        {qualities.map((q, i) => (
                          <button
                            key={i}
                            onClick={() => selectQuality(i)}
                            className={`w-full px-3 py-2 text-left text-xs hover:bg-red-500/20 transition ${currentQuality === i ? 'text-red-400 bg-red-500/10' : 'text-white'}`}
                          >
                            {qualityLabel(q)}
                            <span className="text-white/40 ml-1">({Math.round(q.bitrate / 1000)}kbps)</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => {
                    if (document.fullscreenElement) document.exitFullscreen()
                    else videoRef.current?.requestFullscreen()
                  }}
                  className="text-white hover:text-red-400"
                >
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z" />
                  </svg>
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}