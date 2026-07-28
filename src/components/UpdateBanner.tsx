import { useUpdateStore } from '@/stores/useUpdateStore'
import { performUpdateNow } from '@/lib/auto-updater'
import { Sparkles, Download, CheckCircle2, X, RefreshCw, AlertCircle } from 'lucide-react'

export function UpdateBanner() {
  const { status, progress, manifest, errorMsg, dismissed, dismiss, reset } = useUpdateStore()

  if (dismissed || status === 'IDLE' || status === 'CHECKING') {
    return null
  }

  return (
    <div className="fixed bottom-6 right-6 left-6 sm:left-auto sm:max-w-md z-[9999] pointer-events-auto animate-in slide-in-from-bottom-5 duration-300">
      <div className="relative rounded-2xl bg-zinc-950/90 backdrop-blur-2xl border border-white/10 p-4 sm:p-5 shadow-2xl shadow-purple-950/30 text-white overflow-hidden">
        {/* Background glow */}
        <div className="absolute -top-12 -right-12 w-32 h-32 bg-purple-600/20 rounded-full blur-2xl pointer-events-none" />

        {/* Close Button (for available or error state) */}
        {(status === 'AVAILABLE' || status === 'ERROR' || status === 'SUCCESS') && (
          <button
            onClick={dismiss}
            className="absolute top-3.5 right-3.5 p-1.5 rounded-full text-zinc-400 hover:text-white hover:bg-white/10 transition-colors bg-transparent border-none cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        {/* State 1: UPDATE AVAILABLE */}
        {status === 'AVAILABLE' && manifest && (
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-purple-500/20 border border-purple-500/30 text-purple-400">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm sm:text-base font-semibold text-white">
                  Update Available (v{manifest.latest_version})
                </h4>
                <p className="text-xs text-zinc-400 leading-normal mt-0.5">
                  New performance improvements and features ready to install.
                </p>
              </div>
            </div>

            {manifest.changelog && manifest.changelog.length > 0 && (
              <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-3 text-xs text-zinc-300 space-y-1">
                {manifest.changelog.slice(0, 2).map((item, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-purple-400 shrink-0" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-center gap-2 pt-1">
              <button
                onClick={() => performUpdateNow()}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-xs sm:text-sm font-semibold text-white transition-all shadow-md shadow-purple-900/30 border-none cursor-pointer active:scale-[0.98]"
              >
                <Download className="w-4 h-4" />
                <span>Update Now</span>
              </button>
              <button
                onClick={dismiss}
                className="px-3.5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-medium text-zinc-400 hover:text-white transition-colors border-none cursor-pointer"
              >
                Later
              </button>
            </div>
          </div>
        )}

        {/* State 2: DOWNLOADING */}
        {status === 'DOWNLOADING' && (
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-purple-500/20 border border-purple-500/30 text-purple-400 animate-pulse">
                <Download className="w-5 h-5 animate-bounce" />
              </div>
              <div className="flex-1">
                <div className="flex items-center justify-between text-sm font-semibold text-white">
                  <span>Downloading Update...</span>
                  <span className="text-purple-400">{progress}%</span>
                </div>
                <p className="text-xs text-zinc-400 mt-0.5">Fetching latest HPRIME bundle...</p>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-purple-500 to-indigo-500 transition-all duration-300 rounded-full"
                style={{ width: `${Math.max(5, progress)}%` }}
              />
            </div>
          </div>
        )}

        {/* State 3: APPLYING */}
        {status === 'APPLYING' && (
          <div className="flex items-center gap-3 py-1">
            <div className="p-2.5 rounded-xl bg-indigo-500/20 border border-indigo-500/30 text-indigo-400">
              <RefreshCw className="w-5 h-5 animate-spin" />
            </div>
            <div>
              <h4 className="text-sm font-semibold text-white">Applying Update...</h4>
              <p className="text-xs text-zinc-400 mt-0.5">Reloading app with fresh assets</p>
            </div>
          </div>
        )}

        {/* State 4: SUCCESS */}
        {status === 'SUCCESS' && (
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-emerald-500/20 border border-emerald-500/30 text-emerald-400">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-white">HPRIME Updated!</h4>
                <p className="text-xs text-emerald-400/90 mt-0.5">You are running the latest version.</p>
              </div>
            </div>
            <button
              onClick={reset}
              className="px-3 py-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-xs font-medium text-emerald-300 transition-colors border-none cursor-pointer"
            >
              Done
            </button>
          </div>
        )}

        {/* State 5: ERROR */}
        {status === 'ERROR' && (
          <div className="space-y-3">
            <div className="flex items-center gap-3 text-red-400">
              <div className="p-2 rounded-xl bg-red-500/20 border border-red-500/30">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-white">Update Error</h4>
                <p className="text-xs text-red-400/90 mt-0.5">{errorMsg || 'Failed to update'}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => performUpdateNow()}
                className="flex-1 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-medium text-white transition-colors border-none cursor-pointer"
              >
                Retry
              </button>
              <button
                onClick={dismiss}
                className="py-2 px-3 rounded-xl bg-transparent text-xs text-zinc-400 hover:text-white transition-colors border-none cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
