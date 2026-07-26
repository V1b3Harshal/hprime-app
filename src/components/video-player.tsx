/* eslint-disable @typescript-eslint/no-explicit-any */
"use client"

import { useState, useEffect, useMemo, useRef } from "react"
import { api } from "@/lib/api"
import { Loader2, AlertCircle, Maximize, Minimize } from "lucide-react"
import { traceAction } from "@/components/activity-tracker"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { useUserContent } from "@/components/user-content-provider"
import posthog from "posthog-js"

// --- 1. SEPARATE PARSING LAYER ---
export interface PlaybackStats {
    currentTime?: number
    duration?: number
    isEnded?: boolean
    episodeChange?: { season: number; episode: number }
    genericError?: string
}

export function parseProviderMessage(origin: string, rawData: any, tmdbId: number): PlaybackStats | null {
    if (!rawData) return null;

    // Unwrap forwarded events from the SAMEORIGIN player shield
    const isShielded = rawData?.source === 'hprime_player_shield';
    const trueOrigin = isShielded ? rawData.origin : origin;
    const rawPayload = isShielded ? rawData.data : rawData;

    if (!trueOrigin || !rawPayload) return null;

    // Parse JSON ONCE if rawPayload is a string to prevent CPU frame drops on 60fps timeupdate events
    let payload = rawPayload;
    if (typeof rawPayload === 'string') {
        if (!rawPayload.startsWith('{') && !rawPayload.startsWith('[')) return null;
        try { payload = JSON.parse(rawPayload) } catch { return null }
    }

    const stats: PlaybackStats = {};

    // Auto-extract current playback time and duration
    let extractedTime: number | undefined;
    let extractedDuration: number | undefined;

    if (trueOrigin === 'https://peachify.top' && payload?.type === 'PLAYER_EVENT' && payload.data) {
        extractedTime = payload.data.currentTime;
        extractedDuration = payload.data.duration;
    } else if (trueOrigin && trueOrigin.includes('vidking.net') && payload?.type === 'PLAYER_EVENT' && payload?.data) {
        extractedTime = payload.data.currentTime;
        extractedDuration = payload.data.duration;
    } else if (trueOrigin === 'https://vidlink.pro' && payload?.type === 'PLAYER_EVENT' && payload.data) {
        extractedTime = payload.data.currentTime;
        extractedDuration = payload.data.duration;
    } else if (trueOrigin === 'https://player.videasy.net' && payload) {
        extractedTime = payload.timestamp;
        extractedDuration = payload.duration;
    } else if (trueOrigin === 'https://player.vidzee.wtf' && payload?.type === 'PLAYER_EVENT' && payload.data) {
        extractedTime = payload.data.currentTime;
        extractedDuration = payload.data.duration;
    } else if (trueOrigin === 'https://vidnest.fun') {
        extractedTime = payload?.type === 'PLAYER_EVENT' ? payload.data?.currentTime : payload?.currentTime;
        extractedDuration = payload?.type === 'PLAYER_EVENT' ? payload.data?.duration : payload?.duration;
    } else if (trueOrigin && trueOrigin.includes('vidrock.ru') && payload?.type === 'PLAYER_EVENT' && payload.data) {
        extractedTime = payload.data.currentTime;
        extractedDuration = payload.data.duration;
    }

    if (typeof extractedTime === 'number' && !isNaN(extractedTime)) stats.currentTime = extractedTime;
    if (typeof extractedDuration === 'number' && !isNaN(extractedDuration)) stats.duration = extractedDuration;

    // Error detection
    const genericEventName = payload?.type === 'PLAYER_EVENT' ? payload?.data?.event : payload?.event;
    const genericErrorStr = payload?.type === 'PLAYER_EVENT' ? (payload?.data?.error || payload?.data?.message) : (payload?.error || payload?.message);
    if (genericEventName === 'error' || payload?.type === 'error' || genericEventName === 'Error') {
        stats.genericError = typeof genericErrorStr === 'string' ? genericErrorStr : JSON.stringify(genericErrorStr || payload);
    }

    if (genericEventName === 'ended' || payload?.type === 'ended') stats.isEnded = true;

    // Handle provider-specific structures for TV episode stepping
    if (trueOrigin === 'https://peachify.top') {
        if (payload?.type === 'MEDIA_DATA' && payload.data?.[tmdbId]) {
            const item = payload.data[tmdbId];
            stats.episodeChange = { season: parseInt(item.last_season_watched), episode: parseInt(item.last_episode_watched) };
        }
    } else if (trueOrigin === 'https://vidcore.net') {
        if (payload?.mediaId && payload.mediaType === 'tv') {
            stats.episodeChange = { season: parseInt(payload.season), episode: parseInt(payload.episode) };
        }
    } else if (trueOrigin && trueOrigin.includes('vidking.net')) {
        if (payload?.type === 'PLAYER_EVENT' && payload.data?.mediaType === 'tv' && payload.data.season && payload.data.episode) {
            stats.episodeChange = { season: parseInt(payload.data.season), episode: parseInt(payload.data.episode) };
        }
    } else if (trueOrigin === 'https://vidlink.pro') {
        if (payload?.type === 'MEDIA_DATA' && payload.data?.[tmdbId]) {
            const item = payload.data[tmdbId];
            stats.episodeChange = { season: parseInt(item.last_season_watched), episode: parseInt(item.last_episode_watched) };
        } else if (payload?.type === 'PLAYER_EVENT' && payload.data?.mediaType === 'tv' && payload.data.season && payload.data.episode) {
            stats.episodeChange = { season: parseInt(payload.data.season), episode: parseInt(payload.data.episode) };
        }
    } else if (trueOrigin === 'https://player.videasy.net') {
        if (payload?.type === 'tv' && payload.season && payload.episode) {
            stats.episodeChange = { season: parseInt(payload.season), episode: parseInt(payload.episode) };
        }
    } else if (trueOrigin === 'https://player.vidzee.wtf') {
        if (payload?.type === 'MEDIA_DATA' && payload.data?.[tmdbId]) {
            const item = payload.data[tmdbId];
            stats.episodeChange = { season: parseInt(item.last_season_watched), episode: parseInt(item.last_episode_watched) };
        } else if (payload?.type === 'PLAYER_EVENT' && payload.data?.mediaType === 'tv' && payload.data.season && payload.data.episode) {
            stats.episodeChange = { season: parseInt(payload.data.season), episode: parseInt(payload.data.episode) };
        }
    } else if (trueOrigin === 'https://vidnest.fun') {
        if (payload?.type === 'MEDIA_DATA' && payload.data?.[tmdbId]) {
            const item = payload.data[tmdbId];
            stats.episodeChange = { season: parseInt(item.last_season_watched), episode: parseInt(item.last_episode_watched) };
        }
    } else if (trueOrigin && trueOrigin.includes('vidrock.ru')) {
        if (payload?.type === 'MEDIA_DATA' && Array.isArray(payload.data)) {
            const item = payload.data.find((i: any) => i.id === tmdbId);
            if (item) stats.episodeChange = { season: parseInt(item.last_season_watched), episode: parseInt(item.last_episode_watched) };
        } else if (payload?.type === 'PLAYER_EVENT' && payload.data?.mediaType === 'tv' && payload.data.season && payload.data.episode) {
            stats.episodeChange = { season: parseInt(payload.data.season), episode: parseInt(payload.data.episode) };
        }
    }

    return stats;
}

// --- 2. CONFIGURABLE PROVIDER URL GENERATOR ---
export function getProviderUrl(
    provider: string,
    tmdbId: number,
    type: string,
    season: number | undefined,
    episode: number | undefined,
    cb: number,
    initialProgress: number
): string {
    const p = (provider || 'peachify').toLowerCase();
    const isTv = type === 'tv';
    const s = season || 1;
    const e = episode || 1;

    const progressInt = Math.floor(initialProgress || 0);

    if (p.includes('peachify')) {
        const embedPath = isTv ? `/embed/tv/${tmdbId}/${s}/${e}` : `/embed/movie/${tmdbId}`;
        let url = `https://peachify.top${embedPath}?cb=${cb}&autoPlay=true&accent=e50914&cast=hide&pip=hide`;
        if (progressInt > 0) url += `&startAt=${progressInt}&progress=${progressInt}`;
        return url;
    }
    if (p.includes('vidlink')) {
        const embedPath = isTv ? `/tv/${tmdbId}/${s}/${e}` : `/movie/${tmdbId}`;
        let url = `https://vidlink.pro${embedPath}?cb=${cb}&autoplay=true&primaryColor=e50914&secondaryColor=170000&iconColor=e50914&icons=default&title=false&poster=true&player=jw`;
        if (isTv) url += `&nextbutton=true`;
        if (progressInt > 0) url += `&startAt=${progressInt}`;
        return url;
    }
    if (p.includes('111movies')) {
        const embedPath = isTv ? `/tv/${tmdbId}/${s}/${e}` : `/movie/${tmdbId}`;
        return `https://111movies.net${embedPath}?cb=${cb}`;
    }
    if (p.includes('vidsrc')) {
        const embedPath = isTv ? `/embed/tv/${tmdbId}/${s}-${e}` : `/embed/movie/${tmdbId}`;
        let url = `https://vidsrc-embed.ru${embedPath}?cb=${cb}&autoplay=1`;
        if (isTv) url += `&autonext=1`;
        return url;
    }
    if (p.includes('autoembed')) {
        const embedPath = isTv ? `/embed/tv/${tmdbId}/${s}/${e}` : `/embed/movie/${tmdbId}`;
        return `https://player.autoembed.cc${embedPath}?cb=${cb}`;
    }
    if (p.includes('embedmaster')) {
        const embedPath = isTv ? `/tv/${tmdbId}/${s}/${e}` : `/movie/${tmdbId}`;
        return `https://embedmaster.link${embedPath}?cb=${cb}`;
    }
    if (p.includes('vidking')) {
        const embedPath = isTv ? `/embed/tv/${tmdbId}/${s}/${e}` : `/embed/movie/${tmdbId}`;
        let url = `https://www.vidking.net${embedPath}?cb=${cb}&autoPlay=true&color=e50914`;
        if (isTv) url += `&nextEpisode=true&episodeSelector=true`;
        if (progressInt > 0) url += `&progress=${progressInt}`;
        return url;
    }
    if (p.includes('videasy')) {
        const embedPath = isTv ? `/tv/${tmdbId}/${s}/${e}` : `/movie/${tmdbId}`;
        let url = `https://player.videasy.net${embedPath}?cb=${cb}&color=e50914&overlay=true`;
        if (isTv) url += `&nextEpisode=true&episodeSelector=true&autoplayNextEpisode=true`;
        if (progressInt > 0) url += `&progress=${progressInt}`;
        return url;
    }
    if (p.includes('vidcore') || p.includes('vidnest')) {
        const embedPath = isTv ? `/tv/${tmdbId}/${s}/${e}` : `/movie/${tmdbId}`;
        let url = `https://vidnest.fun${embedPath}?cb=${cb}`;
        if (progressInt > 0) url += `&startAt=${progressInt}&progress=${progressInt}`;
        return url;
    }
    if (p.includes('vidzee')) {
        const embedPath = isTv ? `/tv/${tmdbId}/${s}/${e}` : `/movie/${tmdbId}`;
        return `https://player.vidzee.wtf${embedPath}?cb=${cb}`;
    }
    if (p.includes('vidrock')) {
        const embedPath = isTv ? `/tv/${tmdbId}/${s}/${e}` : `/movie/${tmdbId}`;
        let url = `https://vidrock.ru${embedPath}?cb=${cb}&autoplay=true&autonext=true&theme=e50914`;
        if (progressInt > 0) url += `&progress=${progressInt}`;
        return url;
    }
    if (p.includes('smashy')) {
        const embedPath = isTv ? `/tv/${tmdbId}?s=${s}&e=${e}` : `/movie/${tmdbId}`;
        return `https://player.smashy.stream${embedPath}?cb=${cb}`;
    }

    // Default Fallback
    const embedPath = isTv ? `/embed/tv/${tmdbId}/${s}/${e}` : `/embed/movie/${tmdbId}`;
    return `https://peachify.top${embedPath}?cb=${cb}&autoPlay=true&accent=e50914&cast=hide&pip=hide`;
}

// --- 3. CLEAN MODULAR COMPONENT LAYOUT ---
interface VideoPlayerProps {
    tmdbId: number
    type?: "movie" | "tv"
    season?: number
    episode?: number
    onEpisodeChange?: (season: number, episode: number) => void
    provider?: string
    refreshKey?: number
    mediaTitle?: string
    posterPath?: string
    backdropPath?: string
}

export function VideoPlayer({
    tmdbId,
    type = "movie",
    season,
    episode,
    onEpisodeChange,
    provider = "peachify",
    refreshKey = 0,
    mediaTitle,
    posterPath,
    backdropPath,
}: VideoPlayerProps) {
    const [embedUrl, setEmbedUrl] = useState<string | null>(null)
    const [isLoading, setIsLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [sessionId, setSessionId] = useState<string | null>(null)
    const [isFullscreen, setIsFullscreen] = useState(false)
    const [showHud, setShowHud] = useState(false)
    const containerRef = useRef<HTMLDivElement>(null)

    // Consolidated State Reference to prevent stale closure bugs & memory leaks
    const stateRef = useRef({
        sessionId: null as string | null,
        currentTime: 0,
        duration: 0,
        lastProgressUpdate: 0,
        hasConfirmedPlayback: false,
        nativeEpisodeAdvance: false,
        blobUrl: null as string | null
    });

    const { addToContinueWatching } = useUserContent();

    // Sync active session ID to ref
    useEffect(() => {
        stateRef.current.sessionId = sessionId;
    }, [sessionId]);

    // Reset playback stats on prop changes
    useEffect(() => {
        stateRef.current.hasConfirmedPlayback = false;
        stateRef.current.currentTime = 0;
        stateRef.current.duration = 0;
        stateRef.current.lastProgressUpdate = 0;
    }, [provider, refreshKey, season, episode]);

    const syncProgress = (time: number, duration: number) => {
        const currentSession = stateRef.current.sessionId;
        if (!currentSession) return;

        const currentT = Math.floor(time);
        const totalD = Math.floor(duration);

        api.put(`/v1/user/session/${currentSession}/progress`, {
            currentTime: currentT,
            totalDuration: totalD
        }).catch(err => {
            if (err?.response?.status !== 401) {
                console.warn("Failed to sync progress to backend:", err);
            }
        });

        const completionPercentage = totalD > 0 ? Math.min((currentT / totalD) * 100, 100) : 0;
        addToContinueWatching({
            id: tmdbId,
            type,
            title: mediaTitle,
            posterPath,
            backdropPath,
            season,
            episode,
            watched_duration: currentT,
            total_duration: totalD,
            completion_percentage: completionPercentage
        });

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('watch-progress-updated', {
                detail: {
                    mediaId: tmdbId.toString(),
                    progress: currentT,
                    duration: totalD,
                    completionPercentage
                }
            }));
        }
    };

    // Global Message Handler Coordinator
    useEffect(() => {
        const handleMessage = (event: MessageEvent) => {
            if (event.data?.source === 'hprime_player_shield' && event.data?.type === 'HPRIME_FULLSCREEN_TOGGLE') {
                if (containerRef.current) {
                    if (event.data.isFullscreen && !document.fullscreenElement) {
                        containerRef.current.requestFullscreen().catch(() => {});
                    } else if (!event.data.isFullscreen && document.fullscreenElement) {
                        document.exitFullscreen().catch(() => {});
                    }
                }
            }

            const parsed = parseProviderMessage(event.origin, event.data, tmdbId);
            if (!parsed) return;

            if (typeof parsed.currentTime === 'number' && !isNaN(parsed.currentTime)) {
                stateRef.current.currentTime = parsed.currentTime;

                if (parsed.currentTime > 0 && !stateRef.current.hasConfirmedPlayback) {
                    stateRef.current.hasConfirmedPlayback = true;
                    if (process.env.NEXT_PUBLIC_POSTHOG_KEY && typeof window !== 'undefined') {
                        posthog.capture('Playback Confirmed', {
                            provider,
                            media_title: mediaTitle,
                            tmdb_id: tmdbId,
                            media_type: type
                        });
                    }
                }
            }

            if (typeof parsed.duration === 'number' && !isNaN(parsed.duration)) {
                stateRef.current.duration = parsed.duration;
            }

            if (parsed.genericError) {
                console.error(`Provider error caught via postMessage:`, parsed.genericError);
                if (process.env.NEXT_PUBLIC_POSTHOG_KEY && typeof window !== 'undefined') {
                    posthog.capture('Playback Failed', {
                        error_message: parsed.genericError,
                        provider,
                        media_title: mediaTitle,
                        tmdb_id: tmdbId,
                        season,
                        episode,
                        type,
                        source: 'provider_postmessage'
                    });
                }
            }

            if (parsed.currentTime && parsed.duration && stateRef.current.sessionId) {
                const now = Date.now();
                if (now - stateRef.current.lastProgressUpdate > 10000) {
                    stateRef.current.lastProgressUpdate = now;
                    syncProgress(parsed.currentTime, parsed.duration);
                }
            }

            if (parsed.episodeChange && type === 'tv') {
                const { season: s, episode: e } = parsed.episodeChange;
                if (!isNaN(s) && !isNaN(e) && (s !== season || e !== episode)) {
                    console.log(`Native Episode Change: S${s}E${e}`);
                    stateRef.current.nativeEpisodeAdvance = true;
                    onEpisodeChange?.(s, e);
                }
            }
        };

        window.addEventListener('message', handleMessage);
        return () => {
            window.removeEventListener('message', handleMessage);

            // Resilient 2026 Unmount tracking fallback using navigator.sendBeacon
            const { sessionId: finalSession, currentTime: finalTime, duration: finalDur } = stateRef.current;
            if (finalSession && finalTime > 0) {
                const payload = JSON.stringify({
                    currentTime: Math.floor(finalTime),
                    totalDuration: Math.floor(finalDur)
                });

                const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:3000';
                const endpointUrl = `${apiBase}/v1/user/session/${finalSession}/progress`;

                if (typeof navigator !== 'undefined' && navigator.sendBeacon) {
                    const blob = new Blob([payload], { type: 'application/json' });
                    navigator.sendBeacon(endpointUrl, blob);
                } else {
                    api.put(`/v1/user/session/${finalSession}/progress`, {
                        currentTime: Math.floor(finalTime),
                        totalDuration: Math.floor(finalDur)
                    }).catch(err => console.warn("Failed to sync final progress on unmount:", err));
                }
            }
        };
    }, [season, episode, onEpisodeChange, tmdbId, type, provider, mediaTitle]);

    // Stream Setup & Fetch Lifecycle
    useEffect(() => {
        if (stateRef.current.nativeEpisodeAdvance) {
            stateRef.current.nativeEpisodeAdvance = false;

            const derivedContentId = type === 'tv' ? `${tmdbId}-${season}-${episode}` : `${tmdbId}`;
            api.post('/v1/user/session/start', {
                contentId: derivedContentId,
                contentType: type,
                initialProgress: 0,
                title: mediaTitle,
                posterPath,
                backdropPath,
            }).then(sessResp => {
                if (sessResp.data?.success) {
                    setSessionId(sessResp.data.data.id);
                    addToContinueWatching({
                        id: tmdbId,
                        type,
                        title: mediaTitle,
                        posterPath,
                        backdropPath,
                        season,
                        episode,
                        watched_duration: 0,
                        completion_percentage: 0
                    });
                }
            }).catch(err => console.warn("Failed to start session on auto-advance:", err));

            return;
        }

        let isMounted = true;

        const initializeStream = async () => {
            try {
                setIsLoading(true);
                setError(null);

                const derivedContentId = type === 'tv' ? `${tmdbId}-${season}-${episode}` : `${tmdbId}`;

                if (type === 'tv' && (!season || !episode)) {
                    setError("Season and episode required");
                    setIsLoading(false);
                    return;
                }

                let initialProgress = 0;
                try {
                    const sessResp = await api.post('/v1/user/session/start', {
                        contentId: derivedContentId,
                        contentType: type,
                        initialProgress: 0,
                        title: mediaTitle,
                        posterPath,
                        backdropPath,
                    });
                    if (sessResp.data?.success) {
                        setSessionId(sessResp.data.data.id);
                        if (sessResp.data.data.lastProgress > 0) {
                            initialProgress = sessResp.data.data.lastProgress;
                        }
                        addToContinueWatching({
                            id: tmdbId,
                            type,
                            title: mediaTitle,
                            posterPath,
                            backdropPath,
                            season,
                            episode,
                            watched_duration: initialProgress,
                            completion_percentage: 0
                        });
                    }
                } catch (sessErr) {
                    console.warn("Failed to start tracking session:", sessErr);
                }

                if (!isMounted) return;

                const cb = Math.floor(Math.random() * 10000000);
                const streamUrl = getProviderUrl(provider, tmdbId, type, season, episode, cb, initialProgress);

                const htmlShield = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Player</title>
  <style>
    body, html { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; background: #000; }
    iframe { border: 0; width: 100%; height: 100%; position: absolute; top: 0; left: 0; transform: translateZ(0); will-change: transform; }
  </style>
</head>
<body>
  <iframe 
    id="inner-player"
    src="${streamUrl}" 
    allow="accelerometer; autoplay; clipboard-write; encrypted-media *; gyroscope; picture-in-picture; share; fullscreen *"
    allowfullscreen
    referrerpolicy="no-referrer-when-downgrade"
  ></iframe>
  <script>
    document.addEventListener('fullscreenchange', () => {
      window.parent.postMessage({
        source: 'hprime_player_shield',
        type: 'HPRIME_FULLSCREEN_TOGGLE',
        isFullscreen: !!document.fullscreenElement
      }, '*');
    });
    window.addEventListener('message', (event) => {
      window.parent.postMessage({
        source: 'hprime_player_shield',
        origin: event.origin,
        data: event.data
      }, '*');
    });
  </script>
</body>
</html>`;

                // Revoke old Blob URL before generating new one to prevent memory leaks
                if (stateRef.current.blobUrl) {
                    URL.revokeObjectURL(stateRef.current.blobUrl);
                    stateRef.current.blobUrl = null;
                }

                const blob = new Blob([htmlShield], { type: 'text/html' });
                const shieldBlobUrl = URL.createObjectURL(blob);
                stateRef.current.blobUrl = shieldBlobUrl;

                setEmbedUrl(shieldBlobUrl);
            } catch (err: any) {
                if (isMounted) {
                    setError("Failed to load stream. Please try refreshing or switching providers.");
                }
            } finally {
                if (isMounted) setIsLoading(false);
            }
        };

        initializeStream();

        return () => {
            isMounted = false;
            if (stateRef.current.blobUrl) {
                URL.revokeObjectURL(stateRef.current.blobUrl);
                stateRef.current.blobUrl = null;
            }
        };
    }, [tmdbId, type, season, episode, provider, refreshKey]);

    // Unified Activity Tracking
    useEffect(() => {
        if (!tmdbId || !embedUrl) return;

        const contentId = type === 'tv' ? `${tmdbId}-S${season}E${episode}` : tmdbId.toString();

        traceAction('Watching Content', {
            content_id: contentId,
            content_type: type,
            provider
        });

        return () => {
            api.post('/v1/user/sync-session', {
                path: window.location.pathname,
                action: 'Stopped Watching',
                metadata: {
                    content_id: contentId,
                    content_type: type
                }
            }).catch(err => console.error("Failed to log stop watching", err));
        };
    }, [embedUrl, tmdbId, type, season, episode, provider]);

    // Handle Screen Orientation & HPRIME HUD upon Fullscreen state change
    useEffect(() => {
        let hudTimer: ReturnType<typeof setTimeout>;
        const handleFullscreenChange = () => {
            const active = !!(
                document.fullscreenElement ||
                (document as any).webkitFullscreenElement ||
                (document as any).mozFullScreenElement ||
                (document as any).msFullscreenElement
            );
            setIsFullscreen(active);

            if (active) {
                setShowHud(true);
                clearTimeout(hudTimer);
                hudTimer = setTimeout(() => setShowHud(false), 3500);
            } else {
                setShowHud(false);
                try {
                    if (window.screen && window.screen.orientation) {
                        window.screen.orientation.unlock();
                        if (window.matchMedia("(max-width: 768px)").matches) {
                            (window.screen.orientation as any).lock("portrait").catch(() => {});
                        }
                    }
                } catch (error) {
                    console.warn("Could not manage screen orientation on fullscreen exit", error);
                }
            }
        };

        const events = ["fullscreenchange", "webkitfullscreenchange", "mozfullscreenchange", "MSFullscreenChange"];
        events.forEach(event => document.addEventListener(event, handleFullscreenChange));

        return () => {
            clearTimeout(hudTimer);
            events.forEach(event => document.removeEventListener(event, handleFullscreenChange));
        };
    }, []);

    const finalUrl = useMemo(() => embedUrl || "", [embedUrl]);

    const toggleFullscreen = () => {
        if (!containerRef.current) return;
        if (!document.fullscreenElement) {
            containerRef.current.requestFullscreen().catch(() => {});
        } else {
            document.exitFullscreen().catch(() => {});
        }
    };

    if (isLoading) {
        return (
            <div className="flex aspect-video w-full items-center justify-center bg-black rounded-lg border border-white/10">
                <Loader2 className="h-8 w-8 animate-spin text-white" />
            </div>
        )
    }

    if (error || !embedUrl) {
        return (
            <div className="flex aspect-video w-full items-center justify-center bg-black rounded-lg p-4 border border-white/10">
                <Alert variant="destructive" className="max-w-md bg-red-900/20 border-red-900/50">
                    <AlertCircle className="h-4 w-4" />
                    <AlertTitle>Error</AlertTitle>
                    <AlertDescription><div className="text-white/80">{error || "No stream URL found"}</div></AlertDescription>
                </Alert>
            </div>
        )
    }

    return (
        <div ref={containerRef} className="group relative aspect-video w-full rounded-lg bg-black border border-white/10 shadow-2xl transform-gpu [&:fullscreen]:rounded-none [&:fullscreen]:border-0" style={{ contain: 'strict' }}>
            {isFullscreen && showHud && (
                <div className="absolute top-6 left-1/2 -translate-x-1/2 z-50 pointer-events-none transition-all duration-500 animate-in fade-in slide-in-from-top-4">
                    <div className="flex items-center gap-2.5 rounded-full bg-black/85 backdrop-blur-md px-4 py-2 text-xs font-semibold text-white shadow-2xl border border-red-500/40">
                        <span className="relative flex h-2 w-2">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
                        </span>
                        <span className="tracking-wide uppercase">HPRIME Fullscreen</span>
                        <span className="text-white/40">•</span>
                        <span className="text-white/70 font-normal">Press ESC or tap to exit</span>
                    </div>
                </div>
            )}

            {/* HPRIME Custom Fullscreen Controls Button (Positioned Top-Right to avoid overlapping iframe settings/subtitles) */}
            <button
                onClick={toggleFullscreen}
                className="absolute top-4 right-4 z-40 opacity-0 group-hover:opacity-100 transition-all duration-300 flex items-center justify-center p-2.5 rounded-full bg-black/80 backdrop-blur-md text-white/90 hover:text-white hover:bg-red-600 hover:scale-110 border border-white/20 shadow-2xl cursor-pointer"
                title={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
                aria-label={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
            >
                {isFullscreen ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
            </button>

            <iframe
                key={`${refreshKey}-${provider}`}
                src={finalUrl}
                className="absolute inset-0 w-full h-full [&:fullscreen]:w-screen [&:fullscreen]:h-screen"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media *; gyroscope; picture-in-picture; share; fullscreen *"
                loading="eager"
                referrerPolicy="no-referrer-when-downgrade"
            />
        </div>
    )
}
