import { createRoute, Link } from '@tanstack/react-router'
import { rootRoute } from './__root'
import { FileText, ArrowLeft } from 'lucide-react'

export const termsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/terms',
  component: TermsPage,
})

function TermsPage() {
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
          <FileText className="w-6 h-6 text-white" />
        </div>
        <h1 className="text-3xl font-bold tracking-tight">Terms of Service</h1>
      </div>

      <div className="space-y-6 text-zinc-300 text-sm sm:text-base leading-relaxed">
        <p className="text-zinc-400 text-xs">Last updated: July 2026</p>

        <section className="space-y-2">
          <h2 className="text-xl font-semibold text-white">1. Agreement to Terms</h2>
          <p>
            By accessing or using the HPRIME application and services, you agree to be bound by these Terms of Service and all applicable guidelines.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-xl font-semibold text-white">2. User Accounts</h2>
          <p>
            You are responsible for maintaining the confidentiality of your account credentials and for all activities that occur under your account.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-xl font-semibold text-white">3. Content Availability</h2>
          <p>
            HPRIME provides a client interface and index for streaming media. Service availability and content index updates occur dynamically.
          </p>
        </section>
      </div>
    </div>
  )
}
