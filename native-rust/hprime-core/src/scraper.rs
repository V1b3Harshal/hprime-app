use regex::Regex;
use serde::{Deserialize, Serialize};
use serde_json::json;
use sha2::{Digest, Sha256};
use std::time::Duration;
use zeroize::Zeroize;

const MAPPLE_BASE: &str = "https://mapple.rip";
const SOURCES: &[(&str, &str)] = &[
    ("mapple", "Mapple 4K"),
    ("titan", "Titan Moon"),
    ("europa", "Europa Moon"),
    ("ganymede", "Ganymede Moon"),
    ("callisto", "Callisto Moon"),
    ("io", "Io Moon"),
    ("phobos", "Phobos Moon"),
    ("deimos", "Deimos Moon"),
];

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct StreamQuality {
    pub quality: Option<String>,
    pub url: Option<String>,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct NativeStreamResult {
    pub url: String,
    pub raw_url: String,
    pub source_name: String,
    pub qualities: Vec<StreamQuality>,
    pub source: String,
}

#[derive(Deserialize, Debug)]
struct PowChallenge {
    #[serde(rename = "challengeId")]
    challenge_id: String,
    challenge: String,
    difficulty: usize,
}

#[derive(Deserialize, Debug)]
struct PlaybackInitResponse {
    token: Option<String>,
    pow: Option<PowChallenge>,
}

#[derive(Deserialize, Debug)]
struct EncryptResponse {
    url: Option<String>,
}

#[derive(Deserialize, Debug)]
struct StreamDataInner {
    stream_url: Option<String>,
    qualities: Option<Vec<StreamQuality>>,
}

#[derive(Deserialize, Debug)]
struct StreamEndpointResponse {
    data: Option<StreamDataInner>,
    url: Option<String>,
    qualities: Option<Vec<StreamQuality>>,
}

/// Solves SHA-256 Proof-of-Work puzzle in native CPU registers (<10ms)
pub fn solve_pow_internal(challenge: &str, difficulty: usize) -> u64 {
    let target_prefix_len = difficulty / 4;
    let target_prefix = "0".repeat(target_prefix_len);
    let remaining_bits = difficulty % 4;

    let challenge_bytes = challenge.as_bytes();
    let mut nonce: u64 = 0;
    let mut buffer = Vec::with_capacity(challenge_bytes.len() + 20);

    loop {
        buffer.clear();
        buffer.extend_from_slice(challenge_bytes);
        buffer.extend_from_slice(nonce.to_string().as_bytes());

        let mut hasher = Sha256::new();
        hasher.update(&buffer);
        let hash = hasher.finalize();

        let hex = format!("{:x}", hash);
        if hex.starts_with(&target_prefix) {
            if remaining_bits == 0 {
                return nonce;
            }
            let next_char = hex.chars().nth(target_prefix_len).unwrap_or('f');
            let next_val = u8::from_str_radix(&next_char.to_string(), 16).unwrap_or(15);
            let mask = 16 - (1 << (4 - remaining_bits));
            if (next_val & mask) == 0 {
                return nonce;
            }
        }
        nonce += 1;
    }
}

/// Fully In-Memory Scraper & Resolver
/// Uses ephemeral RAM cookie jar and pure Rust TLS 1.3
pub fn resolve_stream_in_memory(
    tmdb_id: i64,
    media_type: &str,
    season: i32,
    episode: i32,
) -> Result<NativeStreamResult, String> {
    // 1. Build Ephemeral In-Memory HTTP Client (wiped on function return)
    let agent = ureq::AgentBuilder::new()
        .timeout_connect(Duration::from_secs(5))
        .timeout_read(Duration::from_secs(10))
        .user_agent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Safari/537.36")
        .build();

    let page_path = if media_type == "movie" {
        format!("/watch/movie/{}", tmdb_id)
    } else {
        format!("/watch/tv/{}-{}-{}-watch", tmdb_id, season, episode)
    };

    let page_url = format!("{}{}", MAPPLE_BASE, page_path);

    // 2. Fetch HTML Page & Capture Cookies in Memory
    let page_resp = agent
        .get(&page_url)
        .set("Accept", "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8")
        .set("Sec-Fetch-Dest", "document")
        .set("Sec-Fetch-Mode", "navigate")
        .call()
        .map_err(|e| format!("Failed to fetch page: {}", e))?;

    let mut html_body = page_resp
        .into_string()
        .map_err(|e| format!("Failed to read HTML body: {}", e))?;

    // 3. Extract requestToken from in-memory HTML
    let re_token = Regex::new(r#"window\.__REQUEST_TOKEN__\s*=\s*"([^"]+)""#)
        .map_err(|e| format!("Regex compile error: {}", e))?;

    let mut request_token = match re_token.captures(&html_body) {
        Some(caps) => caps.get(1).map(|m| m.as_str().to_string()).unwrap_or_default(),
        None => {
            html_body.zeroize();
            return Err("Request token not found on page".to_string());
        }
    };

    // Free & zeroize HTML buffer
    html_body.zeroize();

    // 4. Request Playback Init (Solve PoW if required)
    let mut init_payload = json!({
        "mediaId": tmdb_id,
        "mediaType": media_type,
        "requestToken": request_token
    });

    if media_type == "tv" {
        init_payload["tv_slug"] = json!(format!("{}-{}", season, episode));
    }

    let init_resp = agent
        .post(&format!("{}/api/playback-init", MAPPLE_BASE))
        .set("Content-Type", "application/json")
        .set("Accept", "application/json")
        .set("Referer", &page_url)
        .send_json(&init_payload);

    let mut session_token = String::new();

    if let Ok(resp) = init_resp {
        if let Ok(init_data) = resp.into_json::<PlaybackInitResponse>() {
            if let Some(tok) = init_data.token {
                session_token = tok;
            } else if let Some(pow) = init_data.pow {
                // Solve PoW in CPU registers
                let nonce = solve_pow_internal(&pow.challenge, pow.difficulty);
                let pow_payload = json!({
                    "mediaId": tmdb_id,
                    "mediaType": media_type,
                    "requestToken": request_token,
                    "tv_slug": if media_type == "tv" { format!("{}-{}", season, episode) } else { "".to_string() },
                    "pow": {
                        "challengeId": pow.challenge_id,
                        "nonce": nonce.to_string()
                    }
                });

                let pow_resp = agent
                    .post(&format!("{}/api/playback-init", MAPPLE_BASE))
                    .set("Content-Type", "application/json")
                    .set("Accept", "application/json")
                    .set("Referer", &page_url)
                    .send_json(&pow_payload);

                if let Ok(p_resp) = pow_resp {
                    if let Ok(p_data) = p_resp.into_json::<PlaybackInitResponse>() {
                        if let Some(tok) = p_data.token {
                            session_token = tok;
                        }
                    }
                }
            }
        }
    }

    // 5. Probe streaming sources in memory
    for (source_id, source_name) in SOURCES {
        let enc_payload = json!({
            "data": {
                "mediaId": tmdb_id,
                "mediaType": media_type,
                "tv_slug": if media_type == "tv" { format!("{}-{}", season, episode) } else { "".to_string() },
                "source": source_id
            },
            "endpoint": "stream-encrypted",
            "requestToken": request_token
        });

        let enc_req = agent
            .post(&format!("{}/api/encrypt", MAPPLE_BASE))
            .set("Content-Type", "application/json")
            .set("Accept", "application/json")
            .set("Referer", &page_url)
            .send_json(&enc_payload);

        if let Ok(enc_resp) = enc_req {
            if let Ok(enc_data) = enc_resp.into_json::<EncryptResponse>() {
                if let Some(rel_url) = enc_data.url {
                    let sep = if rel_url.contains('?') { "&" } else { "?" };
                    let full_stream_url = if rel_url.starts_with("http") {
                        format!("{}{}requestToken={}&token={}", rel_url, sep, request_token, session_token)
                    } else {
                        format!("{}{}{}requestToken={}&token={}", MAPPLE_BASE, rel_url, sep, request_token, session_token)
                    };

                    let stream_req = agent
                        .get(&full_stream_url)
                        .set("Accept", "application/json")
                        .set("Referer", &page_url)
                        .call();

                    if let Ok(s_resp) = stream_req {
                        if let Ok(stream_res) = s_resp.into_json::<StreamEndpointResponse>() {
                            let candidate_url = stream_res
                                .data
                                .as_ref()
                                .and_then(|d| d.stream_url.clone())
                                .or(stream_res.url.clone());

                            if let Some(final_url) = candidate_url {
                                if final_url.starts_with("http") && !final_url.contains("playback-unavailable") {
                                    let qualities = stream_res
                                        .data
                                        .and_then(|d| d.qualities)
                                        .or(stream_res.qualities)
                                        .unwrap_or_default();

                                    // Zeroize temporary tokens before return
                                    request_token.zeroize();
                                    session_token.zeroize();

                                    return Ok(NativeStreamResult {
                                        url: final_url.clone(),
                                        raw_url: final_url,
                                        source_name: source_name.to_string(),
                                        qualities,
                                        source: "rust_native_in_memory".to_string(),
                                    });
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    request_token.zeroize();
    session_token.zeroize();

    Err("Stream resolution failed across all native providers".to_string())
}
