/* eslint-disable @typescript-eslint/no-explicit-any */
import { useSyncExternalStore } from 'react'

export interface EngineState {
  autoEngine: boolean
  activeProviderId: string
  switching: boolean
  switchingToProvider: string | null
  failoverReason: string | null
  healthScore: number
}

let state: EngineState = {
  autoEngine: true,
  activeProviderId: 'mapple',
  switching: false,
  switchingToProvider: null,
  failoverReason: null,
  healthScore: 98,
}

let listeners = new Set<() => void>()

function emit() {
  listeners.forEach(l => l())
}

export function getEngineState(): EngineState {
  return state
}

export function engineSetActive(id: string) {
  if (state.activeProviderId === id) return
  state = { ...state, activeProviderId: id }
  emit()
}

export function engineSetAutoEnabled(v: boolean) {
  if (state.autoEngine === v) return
  state = { ...state, autoEngine: v }
  emit()
}

export function engineSetSwitching(switching: boolean, to: string | null = null, reason: string | null = null) {
  if (state.switching === switching && state.switchingToProvider === to && state.failoverReason === reason) return
  state = { ...state, switching, switchingToProvider: to, failoverReason: reason }
  emit()
}

export function engineSetHealth(score: number) {
  if (state.healthScore === score) return
  state = { ...state, healthScore: score }
  emit()
}

export function engineReset() {
  state = {
    ...state,
    activeProviderId: 'mapple',
    switching: false,
    switchingToProvider: null,
    failoverReason: null,
    healthScore: 98,
  }
  emit()
}

export function usePlayerEngine(): EngineState {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => state
  )
}