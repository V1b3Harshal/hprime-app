import { createRoute, Link } from '@tanstack/react-router'
import { rootRoute } from './__root'
import { Shield, ArrowLeft } from 'lucide-react'

export const privacyRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/privacy',
  component: PrivacyPage,
})

function PrivacyPage() {
  return (
    <div className="min-h-screen bg-black text-white pt-24 pb-16 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto">
      <Link
        to="/"
        className="inline-flex items-center gap-2 text-sm text-zinc-400 hover:text-white transition-colors mb-8 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Home
      </Link>

      <div className="flex items-center gap-3 mb-6">
        <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
          <Shield className="w-6 h-6 text-white" />
        </div>
        <h1 className="text-3xl font-bold tracking-tight">Privacy Policy</h1>
      </div>

      <div className="space-y-6 text-zinc-300 text-sm sm:text-base leading-relaxed">
        <p className="text-zinc-400 text-xs">Last updated: July 2026</p>

        <section className="space-y-2">
          <h2 className="text-xl font-semibold text-white">1. Information We Collect</h2>
          <p>
            When you create an account or sign in with Google on HPRIME, we collect your email address, profile name, and account ID provided by authentication.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-xl font-semibold text-white">2. How We Use Your Information</h2>
          <p>
            Your account information is used strictly to synchronize your watch history, saved watchlist, and device preferences across your active sessions. We never sell or share your data.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-xl font-semibold text-white">3. Data Protection & Security</h2>
          <p>
            We enforce strict security policies and encrypted sessions. You can sign out or request account deletion at any time in your profile settings.
          </p>
        </section>
      </div>
    </div>
  )
}
