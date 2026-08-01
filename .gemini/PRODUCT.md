# HPRIME Product Mission (`PRODUCT.md`)

## Product Overview
HPRIME is a high-performance, private, zero-ad multi-platform streaming application for Web and Android.

## Core Features
1. **Uninterrupted Single-Playback Streaming**:
   - Single-device concurrency enforcement with immediate device takeover.
   - Zero auto-next iframe hijacking or forced binge cards.
2. **Obfuscated Security & Dynamic HMAC Signing**:
   - Per-session dynamic HMAC request signing.
   - TLS pinning & R8 ProGuard bytecode obfuscation on release builds.
3. **Global Unblocked CDN Architecture**:
   - Cloudflare Content Worker edge proxying (`content.hprime.xyz`) for fast, unblocked TMDB image & backdrop delivery.
