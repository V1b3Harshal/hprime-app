'use client';

import * as React from "react"
import { Link } from "@tanstack/react-router"
import { FooterSkeleton } from "@/components/skeletons/footer-skeleton"

import { GlobalFeedbackButton } from "@/components/global-feedback"
import { trackEvent } from "@/lib/analytics"
// Inline DecorIcon to avoid HMR import issues
type DecorPosition = "top-left" | "top-right" | "bottom-right" | "bottom-left"
const _decorPositionClasses: Record<DecorPosition, string> = {
  "top-left": "top-0 left-0 -translate-x-[calc(50%+0.5px)] -translate-y-[calc(50%+0.5px)]",
  "top-right": "top-0 right-0 translate-x-[calc(50%+0.5px)] -translate-y-[calc(50%+0.5px)]",
  "bottom-right": "right-0 bottom-0 translate-x-[calc(50%+0.5px)] translate-y-[calc(50%+0.5px)]",
  "bottom-left": "bottom-0 left-0 -translate-x-[calc(50%+0.5px)] translate-y-[calc(50%+0.5px)]",
}
function DecorIcon({ position = "top-left", className, ...props }: { position?: DecorPosition; className?: string } & React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      aria-hidden="true"
      className={`pointer-events-none absolute z-20 size-2.5 shrink-0 stroke-1 stroke-zinc-400 text-zinc-400 ${_decorPositionClasses[position]} ${className ?? ""}`}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
      {...props}
    >
      <path d="M5 12h14" />
      <path d="M12 5v14" />
    </svg>
  )
}

// Icons
const IconAndroid = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" className="block text-white/80">
    <path d="M17.523 15.341a.999.999 0 1 1 0-1.998.999.999 0 0 1 0 1.998m-11.046 0a.999.999 0 1 1 0-1.998.999.999 0 0 1 0 1.998m11.405-6.02 1.997-3.459a.416.416 0 0 0-.72-.416l-2.022 3.503A11.33 11.33 0 0 0 12 7.85c-1.853 0-3.59.392-5.137 1.1L4.841 5.448a.416.416 0 0 0-.72-.416l1.997 3.459C2.689 11.187.343 14.659 0 18.761h24c-.344-4.102-2.69-7.574-6.118-9.44" />
  </svg>
)

const IconAndroidTV = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" className="block text-white/80">
    <path d="M21 2H3c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h7l-2 3v1h8v-1l-2-3h7c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 12H3V4h18v12z" />
  </svg>
)

const IconInstagram = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" className="block">
    <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.051c-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881z"/>
  </svg>
)

const IconTwitter = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" className="block">
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.744l7.737-8.835L1.254 2.25H8.08l4.253 5.622 5.911-5.622Zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>
)

const IconDiscord = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" className="block">
    <path d="M20.317 4.492c-1.53-.69-3.17-1.2-4.885-1.49a.075.075 0 0 0-.079.036c-.21.369-.444.85-.608 1.23a18.566 18.566 0 0 0-5.487 0 12.36 12.36 0 0 0-.617-1.23A.077.077 0 0 0 8.562 3c-1.714.29-3.354.8-4.885 1.491a.07.07 0 0 0-.032.027C.533 9.093-.32 13.555.099 17.961a.08.08 0 0 0 .031.055 20.03 20.03 0 0 0 5.993 2.98.078.078 0 0 0 .084-.026 13.83 13.83 0 0 0 1.226-1.963.074.074 0 0 0-.041-.104 13.175 13.175 0 0 1-1.872-.878.075.075 0 0 1-.008-.125c.126-.093.252-.19.372-.287a.075.075 0 0 1 .078-.01c3.927 1.764 8.18 1.764 12.061 0a.075.075 0 0 1 .079.009c.12.098.245.195.372.288a.075.075 0 0 1-.006.125c-.598.344-1.22.635-1.873.877a.075.075 0 0 0-.041.105c.36.687.772 1.341 1.225 1.962a.077.077 0 0 0 .084.028 19.963 19.963 0 0 0 6.002-2.981.076.076 0 0 0 .032-.054c.5-5.094-.838-9.52-3.549-13.442a.06.06 0 0 0-.031-.028zM8.02 15.278c-1.182 0-2.157-1.069-2.157-2.38 0-1.312.956-2.38 2.157-2.38 1.21 0 2.176 1.077 2.157 2.38 0 1.312-.956 2.38-2.157 2.38zm7.975 0c-1.183 0-2.157-1.069-2.157-2.38 0-1.312.955-2.38 2.157-2.38 1.21 0 2.176 1.077 2.157 2.38 0 1.312-.946 2.38-2.157 2.38z" />
  </svg>
)

const IconTelegram = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" className="block">
    <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
  </svg>
)

const IconReddit = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" className="block">
    <path d="M12 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0zm5.01 4.744c.688 0 1.25.561 1.25 1.249a1.25 1.25 0 0 1-2.498.056l-2.597-.547-.8 3.747c1.824.07 3.48.632 4.674 1.488.308-.309.73-.491 1.207-.491.968 0 1.754.786 1.754 1.754 0 .716-.435 1.333-1.01 1.614a3.111 3.111 0 0 1 .042.52c0 2.694-3.13 4.87-7.004 4.87-3.874 0-7.004-2.176-7.004-4.87 0-.183.015-.366.043-.534A1.748 1.748 0 0 1 4.028 12c0-.968.786-1.754 1.754-1.754.463 0 .898.196 1.207.49 1.207-.883 2.878-1.43 4.744-1.487l.885-4.182a.342.342 0 0 1 .14-.197.35.35 0 0 1 .238-.042l2.906.617a1.214 1.214 0 0 1 1.108-.701zM9.25 12C8.561 12 8 12.562 8 13.25c0 .687.561 1.248 1.25 1.248.687 0 1.248-.561 1.248-1.249 0-.688-.561-1.249-1.249-1.249zm5.5 0c-.687 0-1.248.561-1.248 1.25 0 .687.561 1.248 1.249 1.248.688 0 1.249-.561 1.249-1.249 0-.687-.562-1.249-1.25-1.249zm-5.466 3.99a.327.327 0 0 0-.231.094.33.33 0 0 0 0 .463c.842.842 2.484.913 2.961.913.477 0 2.105-.056 2.961-.913a.361.361 0 0 0 .029-.463.33.33 0 0 0-.464 0c-.547.533-1.684.73-2.512.73-.828 0-1.979-.196-2.512-.73a.326.326 0 0 0-.232-.095z" />
  </svg>
)

interface SocialLinkProps {
  href: string
  label: string
  icon: React.ReactNode
}

function SocialLink({ href, label, icon }: SocialLinkProps) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-zinc-400 bg-zinc-900/40 hover:text-white hover:bg-zinc-800/60 h-10 w-10 flex items-center justify-center transition-colors duration-200 outline-none cursor-pointer rounded-lg border-none"
      title={label}
      onClick={() => { trackEvent('Clicked Footer Social', { platform: label }) }}
    >
      {icon}
    </a>
  )
}

function CraftedBadge() {
  return (
    <div
      className="px-5 py-2 flex items-center gap-2 select-none bg-zinc-950/40 text-white font-sans text-xs rounded-xl border-none"
    >
      <span className="text-white/40 text-[9px] font-bold uppercase tracking-wider font-sans">Crafted with</span>
      <span className="text-sm text-[#E50914] animate-pulse font-sans">❤</span>
      <span className="text-white/40 text-[9px] font-bold uppercase tracking-wider font-sans">by</span>
      <span className="text-white font-black text-[10px] tracking-wider uppercase ml-0.5 font-sans">Harshal</span>
    </div>
  )
}

interface SiteFooterProps {
  hidden?: boolean
}

export function SiteFooter({ hidden }: SiteFooterProps) {
  const [mounted, setMounted] = React.useState(false)
  React.useEffect(() => {
    setMounted(true)
  }, [])

  if (hidden) return null
  if (!mounted) return <FooterSkeleton />

  const SOCIALS = [
    { href: "https://instagram.com", label: "Instagram", icon: <IconInstagram /> },
    { href: "https://twitter.com", label: "Twitter", icon: <IconTwitter /> },
    { href: "https://discord.gg", label: "Discord", icon: <IconDiscord /> },
    { href: "https://t.me", label: "Telegram", icon: <IconTelegram /> },
    { href: "https://reddit.com", label: "Reddit", icon: <IconReddit /> },
  ]

  const landingUrl = process.env.NEXT_PUBLIC_LANDING_URL || "https://hprime.xyz"

  const NAVIGATION = [
    { label: "Home", href: "/" },
    { label: "Features", href: `${landingUrl}/#features` },
    { label: "FAQs", href: `${landingUrl}/#faqs` },
  ]

  return (
    <footer className="w-full bg-transparent relative z-10 px-6 md:px-16 lg:px-[9.25rem] pb-[calc(2rem+env(safe-area-inset-bottom,0px))] pt-4 md:pt-6">
      <div className="w-full max-w-[1920px] mx-auto">
        {/* Astro-identical: plain relative div with border + extended lines + DecorIcon corners */}
        <div className="relative bg-zinc-950/80 border border-zinc-800/80 shadow-2xl bg-[radial-gradient(50%_80%_at_25%_0%,rgba(255,255,255,0.06),transparent)] select-none rounded-none">
          {/* Extended Borders (lines that cross beyond the corners) */}
          <div className="absolute -inset-y-4 -left-px w-px bg-zinc-800/60 pointer-events-none" />
          <div className="absolute -inset-y-4 -right-px w-px bg-zinc-800/60 pointer-events-none" />
          <div className="absolute -inset-x-4 -top-px h-px bg-zinc-800/60 pointer-events-none" />
          <div className="absolute -right-4 -bottom-px -left-4 h-px bg-zinc-800/60 pointer-events-none" />

          {/* Corner Decor Icons (+ crosshairs at all 4 corners) */}
          <DecorIcon position="top-left" />
          <DecorIcon position="top-right" />
          <DecorIcon position="bottom-left" />
          <DecorIcon position="bottom-right" />

          {/* Main Footer Content */}
          <div className="px-6 py-10 sm:px-8 md:px-12 md:py-12">
            <div className="grid grid-cols-2 gap-8 md:grid-cols-12 md:gap-8">
              
              {/* Brand Column */}
              <div className="col-span-2 md:col-span-4 flex flex-col items-center md:items-start text-center md:text-left">
                <div className="mb-6 flex items-center justify-center md:justify-start">
                  <Link to="/" className="flex-shrink-0 flex items-center opacity-60 hover:opacity-100 transition-opacity duration-300">
                    <img
                      src="/logo3.svg"
                      alt="Hprime Logo"
                      className="h-6 sm:h-8 w-auto object-contain"
                      loading="lazy"
                    />
                  </Link>
                </div>
                
                <p className="text-zinc-400 mb-8 max-w-sm text-sm leading-relaxed font-sans">
                  Your All-in-One Cinema Experience. Discover trending series, global blockbusters, and hidden gems. Track, explore, and experience cinema like never before.
                </p>

                {/* Social Buttons */}
                <div className="flex items-center justify-center md:justify-start gap-3">
                  {SOCIALS.map((link, index) => (
                    <SocialLink
                      key={index}
                      href={link.href}
                      label={link.label}
                      icon={link.icon}
                    />
                  ))}
                </div>
              </div>

              {/* Column 1: Explore */}
              <div className="col-span-1 md:col-span-2 flex flex-col gap-4 font-sans">
                <h4 className="text-white text-sm font-semibold tracking-wider font-sans uppercase">
                  Explore
                </h4>
                <ul className="flex flex-col gap-3 font-sans">
                  {NAVIGATION.map((link, index) => (
                    <li key={index} className="font-sans">
                      {link.href.startsWith("http") ? (
                        <a
                          href={link.href}
                          className="text-zinc-400 hover:text-white text-sm transition-colors font-medium font-sans"
                        >
                          {link.label}
                        </a>
                      ) : (
                        <Link
                          to={link.href as any}
                          className="text-zinc-400 hover:text-white text-sm transition-colors font-medium font-sans"
                        >
                          {link.label}
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </div>

              {/* Column 2: Community */}
              <div className="col-span-1 md:col-span-2 flex flex-col gap-4 font-sans">
                <h4 className="text-white text-sm font-semibold tracking-wider font-sans uppercase">
                  Community
                </h4>
                <ul className="flex flex-col gap-3 font-sans">
                  {SOCIALS.slice(2).map((link, index) => (
                    <li key={index} className="font-sans">
                      <a
                        href={link.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-zinc-400 hover:text-white text-sm transition-colors font-medium flex items-center gap-2 font-sans"
                        onClick={() => { trackEvent('Clicked Footer Social', { platform: link.label }) }}
                      >
                        {link.icon}
                        <span>{link.label}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Column 3: Downloads */}
              <div className="col-span-1 md:col-span-2 flex flex-col gap-4 font-sans">
                <h4 className="text-white text-sm font-semibold tracking-wider font-sans uppercase">
                  Downloads
                </h4>
                <div className="flex items-center gap-1.5 w-full">
                  <a
                    href="/"
                    aria-label="Download Hprime App for Android"
                    onClick={() => { trackEvent('Clicked Footer Download', { platform: 'Android' }) }}
                  >
                    <button
                      type="button"
                      className="h-11 w-11 flex items-center justify-center bg-zinc-900/60 hover:bg-zinc-800/80 text-white border border-white/5 p-0 cursor-pointer transition-colors duration-200"
                    >
                      <IconAndroid />
                    </button>
                  </a>

                  <a
                    href="/"
                    aria-label="Download Hprime App for Android TV"
                    onClick={() => { trackEvent('Clicked Footer Download', { platform: 'Android TV' }) }}
                  >
                    <button
                      type="button"
                      className="h-11 w-11 flex items-center justify-center bg-zinc-900/60 hover:bg-zinc-800/80 text-white border border-white/5 p-0 cursor-pointer transition-colors duration-200"
                    >
                      <IconAndroidTV />
                    </button>
                  </a>
                </div>
              </div>

              {/* Column 4: Feedback */}
              <div className="col-span-1 md:col-span-2 flex flex-col gap-4 font-sans">
                <h4 className="text-white text-sm font-semibold tracking-wider font-sans uppercase">
                  Feedback
                </h4>
                <React.Suspense fallback={null}>
                  <GlobalFeedbackButton />
                </React.Suspense>
              </div>

            </div>
          </div>

          {/* Bottom Bar: Copyright & Legal */}
          <div className="bg-neutral-950/60 px-8 py-6 md:px-12">
            <div className="flex flex-col items-center justify-between gap-4 md:flex-row">
              <p className="text-zinc-500 text-sm font-sans">
                &copy; 2026 Hprime. All rights reserved.
              </p>

              {/* Crafted with love badge */}
              <CraftedBadge />

              <div className="text-zinc-500 flex flex-wrap items-center gap-4 text-xs font-semibold select-none">
                <Link
                  to="/privacy"
                  onClick={() => { trackEvent('Clicked Footer Link', { link: 'Privacy Policy' }) }}
                  className="hover:text-white transition-colors uppercase tracking-widest font-sans"
                >
                  Privacy Policy
                </Link>
                <span className="bg-white/10 h-4 w-px"></span>
                <Link
                  to="/terms"
                  onClick={() => { trackEvent('Clicked Footer Link', { link: 'Terms' }) }}
                  className="hover:text-white transition-colors uppercase tracking-widest font-sans"
                >
                  Terms
                </Link>
                <span className="bg-white/10 h-4 w-px"></span>
                <Link
                  to={"/dmca" as any}
                  onClick={() => { trackEvent('Clicked Footer Link', { link: 'DMCA' }) }}
                  className="hover:text-white transition-colors uppercase tracking-widest font-sans"
                >
                  DMCA
                </Link>
              </div>
            </div>
          </div>

        </div>
      </div>
    </footer>
  )
}
