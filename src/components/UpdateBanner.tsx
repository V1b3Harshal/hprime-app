"use client"

import * as React from "react"
import { useUpdateStore } from "@/stores/useUpdateStore"
import { performUpdateNow } from "@/lib/auto-updater"
import { UpdateCard } from "@/components/molecules/update-card"
import { haptics } from "@/lib/haptics"

/**
 * UpdateBanner Organism — Connects update store to the presentational UpdateCard molecule.
 */
export function UpdateBanner() {
  const { status, progress, manifest, errorMsg, dismissed, dismiss, reset } = useUpdateStore()

  if (dismissed || status === "IDLE" || status === "CHECKING") {
    return null
  }

  const handleUpdate = () => {
    haptics.heavy()
    performUpdateNow()
  }

  const handleReload = () => {
    window.location.reload()
  }

  return (
    <UpdateCard
      status={status}
      version={manifest?.version}
      progress={progress}
      errorMessage={errorMsg || undefined}
      onUpdate={handleUpdate}
      onDismiss={dismiss}
      onReload={handleReload}
      onRetry={reset}
    />
  )
}
