# HPRIME Visual & Design System (`DESIGN.md`)

## 1. Aesthetic Identity & Principles
- **Atmosphere**: Deep Obsidian Dark Mode (`#0a0a0c`). Sleek, cinematic, high-contrast, premium streaming interface.
- **Glassmorphism**: Apple-inspired `backdrop-blur-3xl`, high-blur translucent overlays (`rgba(14,14,18,0.96)`), borderless squircle panels.
- **Color Accents**:
  - Primary Action / Brand: Electric Crimson (`#dc2626`, `red-600`)
  - Rating & Highlights: Amber Gold (`#FFB800`)
  - Secondary Accents: Emerald Mint (`#10b981`), Cyan Spark (`#06b6d4`)
- **Icons**: 100% Phosphor Icons (`@phosphor-icons/react`) only. Thin to medium weight, vector-sharp.

## 2. Component Guidelines
- **Panels**: Use `<AppleSquirclePanel>` for container shapes.
- **Framing**: Use `<BlueprintFrame>` for badges, metadata indicators, and action triggers.
- **Hero Banner**: High-resolution backdrop image proxied via Cloudflare Content Worker (`https://content.hprime.xyz/image/t/p/w1280...`). Direct media logo PNG (w500) overlay with NO text font fallbacks.
- **Typography**: Clean sans-serif hierarchy, uppercase tracking-tighter for headers, monospaced fonts for years and technical metrics.

## 3. Interaction & Motion
- **Haptics**: Native `@capacitor/haptics` triggers on tap (`haptics.light()`, `haptics.medium()`, `haptics.success()`).
- **Transitions**: Smooth Tailwind `animate-in fade-in zoom-in-95 duration-200` entries. Fast, non-blocking UI response.
