/* eslint-disable @typescript-eslint/no-explicit-any */

const KEY = 'hp-provider-health'
const TTL_MS = 10 * 60 * 1000

export interface HealthEntry {
  ok: number
  fail: number
  lastFailAt: number | null
  lastOkAt: number | null
}

interface HealthSnapshot {
  score: number
  degraded: boolean
  lastFailAt: number | null
}

function load(): Record<string, HealthEntry> {
  try {
    const raw = window.localStorage.getItem(KEY)
    if (!raw) return {}
    return JSON.parse(raw)
  } catch {
    return {}
  }
}

function save(map: Record<string, HealthEntry>) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(map))
  } catch {}
}

export function recordProviderSuccess(id: string) {
  const map = load()
  const entry = map[id] || { ok: 0, fail: 0, lastFailAt: null, lastOkAt: null }
  entry.ok++
  entry.lastOkAt = Date.now()
  map[id] = entry
  save(map)
}

export function recordProviderFailure(id: string) {
  const map = load()
  const entry = map[id] || { ok: 0, fail: 0, lastFailAt: null, lastOkAt: null }
  entry.fail++
  entry.lastFailAt = Date.now()
  map[id] = entry
  save(map)
}

export function getProviderHealth(id: string): HealthSnapshot {
  const entry = load()[id]
  if (!entry) return { score: 98, degraded: false, lastFailAt: null }
  const age = entry.lastFailAt ? Date.now() - entry.lastFailAt : Infinity
  if (age > TTL_MS) return { score: 98, degraded: false, lastFailAt: entry.lastFailAt }
  const score = Math.max(0, Math.min(100, 100 - entry.fail * 20 + entry.ok * 2))
  return { score, degraded: score < 60, lastFailAt: entry.lastFailAt }
}