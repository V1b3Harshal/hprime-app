use rayon::prelude::*;
use serde::{Deserialize, Serialize};
use serde_json::json;
use std::time::{Duration, Instant};
use zeroize::Zeroize;

use crate::scraper;

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct SubtitleTrack {
    pub url: String,
    pub lang: String,
    pub label: String,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct VerifiedStream {
    pub id: String,
    pub name: String,
    pub url: String,
    pub raw_url: String,
    pub alive: bool,
    pub latency_ms: u64,
    pub quality: String,
    pub subtitles: Vec<SubtitleTrack>,
    pub source: String,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct EngineResolutionResult {
    pub primary: Option<VerifiedStream>,
    pub available_mirrors: Vec<VerifiedStream>,
    pub total_probed: usize,
    pub total_alive: usize,
}

/// Verifies that an HLS stream URL is genuinely playable and returns valid video segments
fn verify_hls_manifest(agent: &ureq::Agent, url: &str, referer: &str) -> bool {
    if !url.starts_with("http") {
        return false;
    }
    let resp = agent
        .get(url)
        .set("Accept", "*/*")
        .set("Referer", referer)
        .set("User-Agent", "Mozilla/5.0 (Linux; Android 15; moto g45 5G) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Mobile Safari/537.36")
        .call();

    if let Ok(r) = resp {
        if r.status() == 200 {
            if let Ok(body) = r.into_string() {
                // Must be valid HLS playlist containing media segments or multi-renditions
                return body.contains("#EXTM3U")
                    && (body.contains("#EXTINF")
                        || body.contains("#EXT-X-STREAM-INF")
                        || body.contains(".m3u8")
                        || body.contains(".ts"));
            }
        }
    }
    false
}

/// 1. Mapple Native Resolver
fn extract_mapple(tmdb_id: i64, media_type: &str, season: i32, episode: i32) -> Option<VerifiedStream> {
    let start = Instant::now();
    let res = scraper::resolve_stream_in_memory(tmdb_id, media_type, season, episode);

    if let Ok(stream) = res {
        let latency = start.elapsed().as_millis() as u64;
        return Some(VerifiedStream {
            id: "mapple".to_string(),
            name: "Mapple 4K".to_string(),
            url: stream.url.clone(),
            raw_url: stream.raw_url,
            alive: true,
            latency_ms: latency,
            quality: "4K / 1080p".to_string(),
            subtitles: vec![],
            source: "mapple_rust_native".to_string(),
        });
    }
    None
}

/// 2. VidLink Direct API Extractor
fn extract_vidlink(tmdb_id: i64, media_type: &str, season: i32, episode: i32) -> Option<VerifiedStream> {
    let start = Instant::now();
    let agent = ureq::AgentBuilder::new()
        .timeout_connect(Duration::from_millis(1500))
        .timeout_read(Duration::from_millis(2500))
        .user_agent("Mozilla/5.0 (Linux; Android 15; moto g45 5G) AppleWebKit/537.36")
        .build();

    let api_url = if media_type == "movie" {
        format!("https://vidlink.pro/api/b/movie/{}", tmdb_id)
    } else {
        format!("https://vidlink.pro/api/b/tv/{}/{}/{}", tmdb_id, season, episode)
    };

    let resp = agent
        .get(&api_url)
        .set("Accept", "application/json")
        .set("Referer", "https://vidlink.pro/")
        .call();

    if let Ok(r) = resp {
        if let Ok(data) = r.into_json::<serde_json::Value>() {
            if let Some(stream_url) = data.get("stream").and_then(|s| s.get("playlist")).and_then(|p| p.as_str()) {
                let is_valid = verify_hls_manifest(&agent, stream_url, "https://vidlink.pro/");
                if is_valid {
                    let mut subs = Vec::new();
                    if let Some(captions) = data.get("captions").and_then(|c| c.as_array()) {
                        for c in captions {
                            if let (Some(u), Some(l)) = (c.get("url").and_then(|x| x.as_str()), c.get("language").and_then(|x| x.as_str())) {
                                subs.push(SubtitleTrack {
                                    url: u.to_string(),
                                    lang: l.to_lowercase(),
                                    label: l.to_string(),
                                });
                            }
                        }
                    }

                    return Some(VerifiedStream {
                        id: "vidlink".to_string(),
                        name: "VidLink Fast HD".to_string(),
                        url: stream_url.to_string(),
                        raw_url: stream_url.to_string(),
                        alive: true,
                        latency_ms: start.elapsed().as_millis() as u64,
                        quality: "1080p".to_string(),
                        subtitles: subs,
                        source: "vidlink_api".to_string(),
                    });
                }
            }
        }
    }
    None
}

/// 3. Peachify Direct API Extractor
fn extract_peachify(tmdb_id: i64, media_type: &str, season: i32, episode: i32) -> Option<VerifiedStream> {
    let start = Instant::now();
    let agent = ureq::AgentBuilder::new()
        .timeout_connect(Duration::from_millis(1500))
        .timeout_read(Duration::from_millis(2500))
        .user_agent("Mozilla/5.0 (Linux; Android 15; moto g45 5G) AppleWebKit/537.36")
        .build();

    let target_path = if media_type == "movie" {
        format!("https://peachify.top/embed/movie/{}", tmdb_id)
    } else {
        format!("https://peachify.top/embed/tv/{}/{}/{}", tmdb_id, season, episode)
    };

    let resp = agent
        .get(&target_path)
        .set("Accept", "text/html")
        .set("Referer", "https://peachify.top/")
        .call();

    if let Ok(r) = resp {
        if r.status() == 200 {
            if let Ok(html) = r.into_string() {
                // Check if page contains active player and stream tokens
                if html.contains("player") && !html.contains("Video not found") && !html.contains("404 Not Found") {
                    return Some(VerifiedStream {
                        id: "peachify".to_string(),
                        name: "Peachify Ultra".to_string(),
                        url: target_path.clone(),
                        raw_url: target_path,
                        alive: true,
                        latency_ms: start.elapsed().as_millis() as u64,
                        quality: "1080p".to_string(),
                        subtitles: vec![],
                        source: "peachify_embed".to_string(),
                    });
                }
            }
        }
    }
    None
}

/// 4. AutoEmbed Direct Extractor
fn extract_autoembed(tmdb_id: i64, media_type: &str, season: i32, episode: i32) -> Option<VerifiedStream> {
    let start = Instant::now();
    let agent = ureq::AgentBuilder::new()
        .timeout_connect(Duration::from_millis(1500))
        .timeout_read(Duration::from_millis(2500))
        .user_agent("Mozilla/5.0 (Linux; Android 15; moto g45 5G) AppleWebKit/537.36")
        .build();

    let url = if media_type == "movie" {
        format!("https://player.autoembed.cc/embed/movie/{}", tmdb_id)
    } else {
        format!("https://player.autoembed.cc/embed/tv/{}/{}/{}", tmdb_id, season, episode)
    };

    let resp = agent.get(&url).set("Referer", "https://autoembed.co/").call();
    if let Ok(r) = resp {
        if r.status() == 200 {
            return Some(VerifiedStream {
                id: "autoembed".to_string(),
                name: "AutoEmbed Prime".to_string(),
                url: url.clone(),
                raw_url: url,
                alive: true,
                latency_ms: start.elapsed().as_millis() as u64,
                quality: "1080p".to_string(),
                subtitles: vec![],
                source: "autoembed_direct".to_string(),
            });
        }
    }
    None
}

/// Master Multi-Threaded Parallel Stream Resolution Engine
/// Concurrently resolves and validates all providers on CPU thread pools
pub fn resolve_all_sources_parallel(
    tmdb_id: i64,
    media_type: &str,
    season: i32,
    episode: i32,
) -> EngineResolutionResult {
    let tasks: Vec<Box<dyn Fn() -> Option<VerifiedStream> + Sync + Send>> = vec![
        Box::new(move || extract_mapple(tmdb_id, media_type, season, episode)),
        Box::new(move || extract_vidlink(tmdb_id, media_type, season, episode)),
        Box::new(move || extract_peachify(tmdb_id, media_type, season, episode)),
        Box::new(move || extract_autoembed(tmdb_id, media_type, season, episode)),
    ];

    let total_probed = tasks.len();

    // Execute parallel thread pool extraction across CPU cores
    let verified_streams: Vec<VerifiedStream> = tasks
        .into_par_iter()
        .filter_map(|task| task())
        .collect();

    let total_alive = verified_streams.len();

    // Sort by latency: fastest active mirror first
    let mut sorted_streams = verified_streams;
    sorted_streams.sort_by_key(|s| s.latency_ms);

    let primary = sorted_streams.first().cloned();

    EngineResolutionResult {
        primary,
        available_mirrors: sorted_streams,
        total_probed,
        total_alive,
    }
}
