/* eslint-disable @typescript-eslint/no-explicit-any */
"use client"

import { useState, useEffect, useMemo, useRef } from "react"
import { api } from "@/lib/api"
import { supabase } from "@/lib/supabase"
import { Loader2, AlertCircle } from "lucide-react"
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
    } else if (trueOrigin === 'https://cinesrc.st' && payload) {
        if (payload.type === 'cinesrc:timeupdate' || payload.type === 'cinesrc:seeking' || payload.type === 'cinesrc:seeked') {
            extractedTime = payload.currentTime;
            extractedDuration = payload.duration;
        } else if (payload.type === 'cinesrc:loadedmetadata') {
            extractedDuration = payload.duration;
        }
    } else if ((trueOrigin === 'https://player.zxcstream.xyz' || trueOrigin === 'https://zxcstream.xyz') && payload) {
        if (payload.type === 'PLAYER_EVENT' && payload.data) {
            extractedTime = payload.data.currentTime;
            extractedDuration = payload.data.duration;
        } else {
            extractedTime = payload.currentTime;
            extractedDuration = payload.duration;
        }
    } else if ((trueOrigin === 'https://player.vidlove.cc' || trueOrigin === 'https://vidlove.cc') && payload) {
        if (payload.type === 'timeupdate' || payload.type === 'PLAYER_EVENT') {
            extractedTime = payload.currentTime || payload.data?.currentTime;
            extractedDuration = payload.duration || payload.data?.duration;
        } else {
            extractedTime = payload.currentTime;
            extractedDuration = payload.duration;
        }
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
    } else if (trueOrigin === 'https://cinesrc.st') {
        if (payload?.type === 'cinesrc:nextepisode' && payload.season && payload.episode) {
            stats.episodeChange = { season: parseInt(payload.season), episode: parseInt(payload.episode) };
        } else if (payload?.type === 'cinesrc:ended') {
            stats.isEnded = true;
        } else if (payload?.type === 'cinesrc:error') {
            stats.genericError = typeof payload.error === 'string' ? payload.error : 'CineSrc stream error';
        }
    } else if (trueOrigin === 'https://player.zxcstream.xyz' || trueOrigin === 'https://zxcstream.xyz') {
        if (payload?.type === 'MEDIA_DATA' && payload.data?.[tmdbId]) {
            const item = payload.data[tmdbId];
            stats.episodeChange = { season: parseInt(item.last_season_watched), episode: parseInt(item.last_episode_watched) };
        } else if (payload?.type === 'PLAYER_EVENT' && payload.data?.mediaType === 'tv' && payload.data.season && payload.data.episode) {
            stats.episodeChange = { season: parseInt(payload.data.season), episode: parseInt(payload.data.episode) };
        } else if (payload?.type === 'ended') {
            stats.isEnded = true;
        }
    } else if (trueOrigin === 'https://player.vidlove.cc' || trueOrigin === 'https://vidlove.cc') {
        if (payload?.type === 'ended') {
            stats.isEnded = true;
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
        const embedPath = isTv ? `/embed/tv/${tmdbId}/${s}/${e}` : `/embed/movie/${tmdbId}`;
        let url = `https://vidsrc-embed.ru${embedPath}?cb=${cb}&autoplay=1`;
        if (isTv) url += `&autonext=1`;
        return url;
    }
    if (p.includes('vixsrc')) {
        const embedPath = isTv ? `/tv/${tmdbId}/${s}/${e}` : `/movie/${tmdbId}`;
        return `https://vixsrc.to${embedPath}?cb=${cb}`;
    }
    if (p.includes('autoembed')) {
        const embedPath = isTv ? `/tv/tmdb/${tmdbId}-${s}-${e}` : `/movie/tmdb/${tmdbId}`;
        return `https://autoembed.co${embedPath}?cb=${cb}`;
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
        const embedPath = isTv ? `/embed/tv/${tmdbId}/${s}/${e}` : `/embed/movie/${tmdbId}`;
        return `https://player.vidzee.wtf${embedPath}?cb=${cb}`;
    }
    if (p.includes('vidrock')) {
        const embedPath = isTv ? `/tv/${tmdbId}/${s}/${e}` : `/movie/${tmdbId}`;
        let url = `https://vidrock.ru${embedPath}?cb=${cb}&autoplay=true&autonext=true&theme=e50914`;
        if (progressInt > 0) url += `&progress=${progressInt}`;
        return url;
    }
    if (p.includes('vidlove')) {
        const embedPath = isTv ? `/embed/tv/${tmdbId}/${s}/${e}` : `/embed/movie/${tmdbId}`;
        let url = `https://player.vidlove.cc${embedPath}?cb=${cb}&primarycolor=e50914&autoplay=true&poster=true`;
        if (progressInt > 0) url += `&progress=${progressInt}`;
        return url;
    }
    if (p.includes('cinesrc')) {
        const embedPath = isTv ? `/embed/tv/${tmdbId}?s=${s}&e=${e}` : `/embed/movie/${tmdbId}`;
        let url = `https://cinesrc.st${embedPath}${isTv ? '&' : '?'}color=%23e50914&autoplay=true&autoskip=true`;
        if (progressInt > 0) url += `&seek=${progressInt}`;
        return url;
    }
    if (p.includes('zxcstream') || p.includes('zxc')) {
        const embedPath = isTv ? `/player/tv/${tmdbId}/${s}/${e}` : `/player/movie/${tmdbId}`;
        let url = `https://player.zxcstream.xyz${embedPath}?cb=${cb}`;
        if (progressInt > 0) url += `&startAt=${progressInt}&progress=${progressInt}`;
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
        const currentT = Math.floor(time);
        const totalD = Math.floor(duration);

        const completionPercentage = totalD > 0 ? Math.min((currentT / totalD) * 100, 100) : 0;

        // 1. Instant Local Save (0ms Latency)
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

        // 2. Debounced Backend Cloud Sync (Every 20 Seconds)
        if (currentSession) {
            const now = Date.now();
            if (now - stateRef.current.lastProgressUpdate >= 20000) {
                stateRef.current.lastProgressUpdate = now;
                api.put(`/v1/user/session/${currentSession}/progress`, {
                    currentTime: currentT,
                    totalDuration: totalD
                }).catch(() => {});
            }
        }
    };

    // Seek Delta Coordinator (Double-Tap 10s Rewind & Fast-Forward)
    useEffect(() => {
        const handleSeekDelta = (e: Event) => {
            const customEvt = e as CustomEvent;
            const delta = customEvt.detail?.delta || 0;
            if (!delta) return;

            stateRef.current.currentTime = Math.max(0, stateRef.current.currentTime + delta);

            if (containerRef.current) {
                const iframes = containerRef.current.querySelectorAll('iframe');
                iframes.forEach(frame => {
                    try {
                        frame.contentWindow?.postMessage({
                            type: 'HPRIME_PLAYER_SEEK_DELTA',
                            delta
                        }, '*');
                    } catch {}
                });
            }
        };

        window.addEventListener('hprime-seek-delta', handleSeekDelta);
        return () => window.removeEventListener('hprime-seek-delta', handleSeekDelta);
    }, []);

    // Global Message Handler Coordinator
    useEffect(() => {
        const handleMessage = (event: MessageEvent) => {
            if (event.data?.source === 'hprime_player_shield') {
                if (event.data?.type === 'HPRIME_FULLSCREEN_TOGGLE') {
                    if (event.data.isFullscreen && containerRef.current && !document.fullscreenElement) {
                        containerRef.current.requestFullscreen().catch(() => {});
                    }
                } else if (event.data?.type === 'HPRIME_PLAYER_INTERACT') {
                    if (typeof window !== 'undefined') {
                        window.dispatchEvent(new CustomEvent('hprime-player-interact'));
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

            // Resilient unmount tracking fallback using fetch keepalive with auth header
            const { sessionId: finalSession, currentTime: finalTime, duration: finalDur } = stateRef.current;
            if (finalSession && finalTime > 0) {
                const payload = JSON.stringify({
                    currentTime: Math.floor(finalTime),
                    totalDuration: Math.floor(finalDur)
                });

                const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:3000';
                const endpointUrl = `${apiBase}/v1/user/session/${finalSession}/progress`;

                supabase.auth.getSession().then(({ data }) => {
                    const token = data.session?.access_token;
                    fetch(endpointUrl, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            ...(token ? { 'Authorization': `Bearer ${token}` } : {})
                        },
                        body: payload,
                        keepalive: true
                    }).catch(() => {});
                }).catch(() => {});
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

                const isVidsrc = streamUrl.includes('vidsrc');
                const refPolicy = isVidsrc ? 'no-referrer' : 'no-referrer-when-downgrade';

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
    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
    referrerpolicy="${refPolicy}"
  ></iframe>
  <script>
    // Neutralize popup ads spawned by third-party iframe providers
    window.open = function() {
      console.log('[HPRIME Shield] Neutralized provider popup ad');
      return null;
    };

    document.addEventListener('fullscreenchange', () => {
      window.parent.postMessage({
        source: 'hprime_player_shield',
        type: 'HPRIME_FULLSCREEN_TOGGLE',
        isFullscreen: !!document.fullscreenElement
      }, '*');
    });

    ['touchstart', 'click', 'mousemove', 'pointerdown'].forEach(function(evt) {
      document.addEventListener(evt, function() {
        window.parent.postMessage({
          source: 'hprime_player_shield',
          type: 'HPRIME_PLAYER_INTERACT'
        }, '*');
      }, { passive: true });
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

    // Handle Screen Orientation upon Fullscreen exit
    useEffect(() => {
        const handleFullscreenChange = () => {
            const isFullscreen = !!(
                document.fullscreenElement ||
                (document as any).webkitFullscreenElement ||
                (document as any).mozFullScreenElement ||
                (document as any).msFullscreenElement
            );

            if (!isFullscreen) {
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
            events.forEach(event => document.removeEventListener(event, handleFullscreenChange));
        };
    }, []);

    const finalUrl = useMemo(() => embedUrl || "", [embedUrl]);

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
        <div
            ref={containerRef}
            className="group absolute inset-0 bg-black flex items-center justify-center m-0 p-0 overflow-hidden w-full h-full w-[100vw] h-[100vh]"
            style={{
                contain: 'strict'
            }}
        >
            <iframe
                key={`${refreshKey}-${provider}`}
                src={finalUrl}
                className="w-full h-full w-[100vw] h-[100vh] border-0 border-none outline-none ring-0 shadow-none transform-gpu m-0 p-0 absolute inset-0 object-cover"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media *; gyroscope; picture-in-picture; share; fullscreen *"
                loading="eager"
                referrerPolicy="no-referrer-when-downgrade"
            />
        </div>
    )
}
