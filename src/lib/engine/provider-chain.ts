/* eslint-disable @typescript-eslint/no-explicit-any */
import { PROVIDER_REGISTRY } from '@/lib/engine/provider-registry'
import { DIRECT_RESOLVERS, isDirectSource } from '@/lib/engine/direct-resolvers'
import { getProviderHealth } from '@/lib/engine/provider-health'

export function getProviderChain(): string[] {
  const direct = DIRECT_RESOLVERS.map(r => r.id)
  const iframe = PROVIDER_REGISTRY
    .map(p => p.id)
    .filter(id => !isDirectSource(id) && id !== 'mapple')
  return [...direct, ...iframe]
}

export function getAutoFirstCandidate(): string {
  const chain = getProviderChain()
  const healthy = chain.find(id => !getProviderHealth(id).degraded)
  return healthy || chain[0] || 'mapple'
}

export function nextProviderInChain(currentId: string): string | null {
  const chain = getProviderChain()
  const idx = chain.indexOf(currentId)
  if (idx === -1) return chain[0] || null
  for (let i = idx + 1; i < chain.length; i++) {
    if (!getProviderHealth(chain[i]).degraded) return chain[i]
  }
  return null
}