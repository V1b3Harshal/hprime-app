package com.hprime.app;

import android.content.Intent;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Local Capacitor plugin that launches the native ExoPlayer activity
 * for directly resolved stream URLs (Mapple & future scraped providers).
 *
 * The play() promise stays PENDING until the player reports its real outcome:
 *   resolve {result:"started"}  - playback actually began (STATE_READY)
 *   resolve {result:"closed"}   - activity finished before playback started (user bailed)
 *   reject  {message:"..."}     - native playback error (auto-failover in the web layer)
 */
@CapacitorPlugin(name = "ExoPlayer")
public class ExoPlayerPlugin extends Plugin {

    private static ExoPlayerPlugin sInstance;
    private volatile PluginCall pendingPlayCall;

    @Override
    public void load() {
        super.load();
        sInstance = this;
        // Eagerly verify & pre-warm Rust native core
        NativeSecurityCore.isRustCoreLoaded();
    }

    @PluginMethod
    public void solvePow(PluginCall call) {
        String challenge = call.getString("challenge");
        Integer difficulty = call.getInt("difficulty", 10);
        if (challenge == null) {
            call.reject("challenge is required");
            return;
        }

        getBridge().execute(() -> {
            String nonce = NativeSecurityCore.solvePowFast(challenge, difficulty);
            JSObject ret = new JSObject();
            ret.put("nonce", nonce);
            call.resolve(ret);
        });
    }
    @PluginMethod
    public void resolveStream(PluginCall call) {
        Long tmdbId = call.getLong("tmdbId");
        if (tmdbId == null) {
            Integer idInt = call.getInt("tmdbId");
            if (idInt != null) {
                tmdbId = idInt.longValue();
            }
        }
        if (tmdbId == null) {
            call.reject("tmdbId is required");
            return;
        }

        String mediaType = call.getString("mediaType", "movie");
        int season = call.getInt("season", 1);
        int episode = call.getInt("episode", 1);
        final long finalTmdbId = tmdbId;

        getBridge().execute(() -> {
            try {
                String rawJson = NativeSecurityCore.resolveStreamDirect(finalTmdbId, mediaType, season, episode);
                JSObject ret = new JSObject(rawJson);
                if (ret.has("error") && !ret.has("url")) {
                    call.reject(ret.getString("error", "Native resolution failed"));
                } else {
                    call.resolve(ret);
                }
            } catch (Exception e) {
                call.reject("Failed to parse native resolution response: " + e.getMessage());
            }
        });
    }
    @PluginMethod
    public void resolveAllStreams(PluginCall call) {
        Long tmdbId = call.getLong("tmdbId");
        if (tmdbId == null) {
            Integer idInt = call.getInt("tmdbId");
            if (idInt != null) {
                tmdbId = idInt.longValue();
            }
        }
        if (tmdbId == null) {
            call.reject("tmdbId is required");
            return;
        }

        String mediaType = call.getString("mediaType", "movie");
        int season = call.getInt("season", 1);
        int episode = call.getInt("episode", 1);
        final long finalTmdbId = tmdbId;

        getBridge().execute(() -> {
            try {
                String rawJson = NativeSecurityCore.resolveAllStreamsNative(finalTmdbId, mediaType, season, episode);
                JSObject ret = new JSObject(rawJson);
                call.resolve(ret);
            } catch (Exception e) {
                call.reject("Failed to parse multi-source resolution response: " + e.getMessage());
            }
        });
    }
    @PluginMethod
    public void play(PluginCall call) {
        String url = call.getString("url");
        if (url == null || url.isEmpty()) {
            call.reject("url is required");
            return;
        }
        if (pendingPlayCall != null) {
            pendingPlayCall.reject("Superseded by a new play request");
            pendingPlayCall = null;
        }

        String referer = call.getString("referer", "https://mapple.rip/");
        String origin = call.getString("origin", "https://mapple.rip");
        String cookie = call.getString("cookie", "");
        String title = call.getString("title", "");
        String sourceName = call.getString("sourceName", "Mapple 4K");
        double resumeSec = call.getDouble("resume", 0.0);
        com.getcapacitor.JSArray subtitles = call.getArray("subtitles");
        com.getcapacitor.JSArray availableServers = call.getArray("availableServers");
        com.getcapacitor.JSObject nextEpisode = call.getObject("nextEpisode");
        com.getcapacitor.JSArray recommendations = call.getArray("recommendations");
        boolean isMovie = Boolean.TRUE.equals(call.getBoolean("isMovie", false));

        // Seamless In-Player Handoff if player is already active
        NativePlayerActivity current = NativePlayerActivity.sCurrentActivity;
        if (current != null && !current.isFinishing()) {
            current.playNewStream(
                    url,
                    title,
                    nextEpisode != null ? nextEpisode.toString() : null,
                    subtitles != null ? subtitles.toString() : null,
                    availableServers != null ? availableServers.toString() : null
            );
            call.resolve(new JSObject().put("result", "started"));
            return;
        }

        Intent intent = new Intent(getContext(), NativePlayerActivity.class);
        intent.putExtra("url", url);
        intent.putExtra("referer", referer);
        intent.putExtra("origin", origin);
        intent.putExtra("cookie", cookie);
        intent.putExtra("title", title);
        intent.putExtra("sourceName", sourceName);
        intent.putExtra("resumeMs", (long) (resumeSec * 1000));
        intent.putExtra("isMovie", isMovie);
        if (subtitles != null) {
            intent.putExtra("subtitlesJson", subtitles.toString());
        }
        if (availableServers != null) {
            intent.putExtra("serversJson", availableServers.toString());
        }
        if (nextEpisode != null) {
            intent.putExtra("nextEpisodeJson", nextEpisode.toString());
        }
        if (recommendations != null) {
            intent.putExtra("recommendationsJson", recommendations.toString());
        }
        long introStartMs = call.getInt("introStartMs", 0).longValue();
        long introEndMs = call.getInt("introEndMs", isMovie ? 0 : 85000).longValue();
        intent.putExtra("introStartMs", introStartMs);
        intent.putExtra("introEndMs", introEndMs);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(intent);
        pendingPlayCall = call;
    }

    public static void sendNextEpisodeEvent(int season, int episode) {
        ExoPlayerPlugin inst = sInstance;
        if (inst == null) return;
        JSObject data = new JSObject();
        data.put("season", season);
        data.put("episode", episode);
        inst.notifyListeners("nextEpisode", data);
    }

    public static void sendOpenMediaEvent(int mediaId, String mediaType) {
        ExoPlayerPlugin inst = sInstance;
        if (inst == null) return;
        JSObject data = new JSObject();
        data.put("mediaId", mediaId);
        data.put("mediaType", mediaType);
        inst.notifyListeners("openMedia", data);
    }

    /** Called by NativePlayerActivity to report the outcome. */
    public static void reportPlaybackResult(String result, String message) {
        ExoPlayerPlugin inst = sInstance;
        if (inst == null) return;
        inst.resolvePending(result, message);
    }

    private synchronized void resolvePending(String result, String message) {
        PluginCall call = pendingPlayCall;
        pendingPlayCall = null;
        if (call == null) return;

        if ("started".equals(result)) {
            call.resolve(new JSObject().put("result", "started"));
        } else if (result != null && result.startsWith("next_episode")) {
            JSObject res = new JSObject().put("result", "next_episode");
            String[] parts = result.split(":");
            if (parts.length >= 3) {
                try {
                    res.put("season", Integer.parseInt(parts[1]));
                    res.put("episode", Integer.parseInt(parts[2]));
                } catch (Exception ignored) {}
            }
            call.resolve(res);
        } else if (result != null && result.startsWith("open_media")) {
            JSObject res = new JSObject().put("result", "open_media");
            String[] parts = result.split(":");
            if (parts.length >= 3) {
                try {
                    res.put("mediaId", Integer.parseInt(parts[1]));
                    res.put("mediaType", parts[2]);
                } catch (Exception ignored) {}
            }
            call.resolve(res);
        } else if ("closed".equals(result)) {
            long watchedSec = 0;
            long totalSec = 0;
            if (message != null && message.contains(":")) {
                try {
                    String[] p = message.split(":");
                    watchedSec = Long.parseLong(p[0]);
                    totalSec = Long.parseLong(p[1]);
                } catch (Exception ignored) {}
            }
            call.resolve(new JSObject()
                    .put("result", "closed")
                    .put("watchedSec", watchedSec)
                    .put("totalSec", totalSec)
            );
            call.reject(message == null ? "Native playback failed" : message, "NATIVE_PLAYER_ERROR");
        }
    }
}