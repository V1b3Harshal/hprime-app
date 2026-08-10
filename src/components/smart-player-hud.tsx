"use client"

import { useState } from 'react'
import { Activity, RefreshCw, AlertTriangle, ShieldCheck, ChevronDown, Check } from 'lucide-react'
import { ProviderAdapter, PROVIDER_REGISTRY } from '@/lib/engine/provider-registry'

interface SmartPlayerHudProps {
  activeProvider: ProviderAdapter
  isAutoEngine: boolean
  healthScore?: number
  isSwitching?: boolean
  switchingToProvider?: string
  failoverReason?: string
  onToggleAutoEngine: () => void
  onManualSelectProvider: (providerId: string) => void
}

export function SmartPlayerHud({
  activeProvider,
  isAutoEngine,
  healthScore = 98,
  isSwitching = false,
  switchingToProvider,
  failoverReason,
  onToggleAutoEngine,
  onManualSelectProvider,
}: SmartPlayerHudProps) {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <div className="relative inline-block text-left z-30">
      {/* Active HUD Badge */}
      <div className="flex items-center gap-1.5 bg-black/75 hover:bg-black/90 text-white/90 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/10 shadow-lg text-xs transition">
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="flex items-center gap-1.5 hover:text-white transition cursor-pointer"
        >
          {isAutoEngine ? (
            <Activity className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
          ) : (
            <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
          )}
          <span className="font-medium tracking-wide">
            {isAutoEngine ? `Smart: ${activeProvider.name}` : `Manual: ${activeProvider.name}`}
          </span>
          <span className="text-[10px] bg-white/10 px-1.5 py-0.5 rounded text-white/70">
            {healthScore}%
          </span>
          <ChevronDown className={`w-3 h-3 text-white/60 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {/* Auto-Switching Toast Notification */}
      {isSwitching && (
        <div className="absolute top-full left-0 mt-2 min-w-[260px] bg-neutral-900/95 backdrop-blur-md border border-amber-500/30 text-white rounded-xl p-3 shadow-2xl z-50 animate-in fade-in slide-in-from-top-2">
          <div className="flex items-center gap-2 text-amber-400 font-semibold text-xs">
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            <span>Switching stream source...</span>
          </div>
          {failoverReason && (
            <p className="text-[11px] text-white/70 mt-1 leading-snug">
              {failoverReason}
            </p>
          )}
          {switchingToProvider && (
            <p className="text-[11px] text-emerald-400 font-medium mt-1">
              → Switching to {switchingToProvider}
            </p>
          )}
        </div>
      )}

      {/* Manual Override & Server Picker Dropdown */}
      {isOpen && (
        <div className="absolute top-full right-0 sm:left-0 mt-2 w-56 bg-neutral-900/95 backdrop-blur-xl border border-white/15 rounded-xl shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95">
          <div className="px-2 py-1.5 border-b border-white/10 mb-1 flex items-center justify-between">
            <span className="text-[11px] font-semibold text-white/60 uppercase tracking-wider">
              Server Intelligence
            </span>
            <button
              onClick={() => {
                onToggleAutoEngine()
                setIsOpen(false)
              }}
              className={`text-[10px] px-2 py-0.5 rounded-full font-bold transition ${
                isAutoEngine ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-white/10 text-white/70'
              }`}
            >
              {isAutoEngine ? 'Auto On' : 'Manual'}
            </button>
          </div>

          <div className="space-y-0.5 max-h-56 overflow-y-auto">
            {PROVIDER_REGISTRY.map(provider => {
              const isSelected = provider.id === activeProvider.id
              return (
                <button
                  key={provider.id}
                  onClick={() => {
                    onManualSelectProvider(provider.id)
                    setIsOpen(false)
                  }}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-left transition ${
                    isSelected
                      ? 'bg-red-600/20 text-red-400 border border-red-500/30 font-semibold'
                      : 'text-white/80 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    {provider.name}
                    {provider.capabilities.maxQuality && (
                      <span className="text-[9px] bg-white/10 px-1 py-0.2 rounded text-white/50">
                        {provider.capabilities.maxQuality}
                      </span>
                    )}
                  </span>
                  {isSelected && <Check className="w-3.5 h-3.5 text-red-400" />}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
