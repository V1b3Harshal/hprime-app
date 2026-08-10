"use client"

import { useState } from 'react'
import { ThumbsUp, ThumbsDown, Zap, AlertTriangle, X } from 'lucide-react'
import { telemetryPipeline } from '@/lib/engine/telemetry-pipeline'

interface StreamFeedbackModalProps {
  providerId: string
  onClose: () => void
}

export function StreamFeedbackModal({ providerId, onClose }: StreamFeedbackModalProps) {
  const [submitted, setSubmitted] = useState(false)

  const handleFeedback = (rating: 'good' | 'buffering' | 'failed') => {
    telemetryPipeline.track({
      transactionId: `survey_${Date.now()}`,
      providerId,
      eventType: 'feedback',
      metrics: { rating },
    })
    setSubmitted(true)
    setTimeout(() => {
      onClose()
    }, 1200)
  }

  return (
    <div className="fixed bottom-6 right-6 z-50 bg-neutral-900/95 backdrop-blur-xl border border-white/15 rounded-2xl p-4 shadow-2xl max-w-xs w-full animate-in fade-in slide-in-from-bottom-4">
      <button
        onClick={onClose}
        className="absolute top-2.5 right-2.5 text-white/40 hover:text-white transition"
      >
        <X className="w-4 h-4" />
      </button>

      {!submitted ? (
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-white/60 mb-1">
            Stream Feedback
          </h4>
          <p className="text-sm text-white font-medium mb-3">
            How was your playback on {providerId}?
          </p>

          <div className="grid grid-cols-3 gap-2">
            <button
              onClick={() => handleFeedback('good')}
              className="flex flex-col items-center gap-1 bg-white/5 hover:bg-emerald-500/20 border border-white/10 hover:border-emerald-500/30 text-white p-2.5 rounded-xl text-xs font-medium transition cursor-pointer"
            >
              <ThumbsUp className="w-4 h-4 text-emerald-400" />
              <span>Great</span>
            </button>

            <button
              onClick={() => handleFeedback('buffering')}
              className="flex flex-col items-center gap-1 bg-white/5 hover:bg-amber-500/20 border border-white/10 hover:border-amber-500/30 text-white p-2.5 rounded-xl text-xs font-medium transition cursor-pointer"
            >
              <Zap className="w-4 h-4 text-amber-400" />
              <span>Stalls</span>
            </button>

            <button
              onClick={() => handleFeedback('failed')}
              className="flex flex-col items-center gap-1 bg-white/5 hover:bg-red-500/20 border border-white/10 hover:border-red-500/30 text-white p-2.5 rounded-xl text-xs font-medium transition cursor-pointer"
            >
              <ThumbsDown className="w-4 h-4 text-red-400" />
              <span>Failed</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="py-2 text-center text-emerald-400 font-medium text-xs">
          ✓ Thanks! Feedback submitted to Smart Engine.
        </div>
      )}
    </div>
  )
}
