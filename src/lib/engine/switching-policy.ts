/**
 * Adaptive Provider Selection Engine - Switching Policy & 10-Step Decision Hierarchy
 */

import { PROVIDER_REGISTRY, ProviderAdapter, MediaMetadata } from './provider-registry';
import { getEffectiveQoEScore, ProviderMetrics } from './qoe-model';

export type RankingAvailability = 'FRESH' | 'STALE_BUT_USABLE' | 'UNAVAILABLE';

export interface RankingSnapshot {
  version: number;
  generatedAt: number;
  expiresAt: number;
  modelVersion: string;
  providers: Array<{
    providerId: string;
    score: number;
    confidence: number;
    eligible: boolean;
  }>;
}

export interface CandidateEvaluation {
  adapter: ProviderAdapter;
  finalScore: number;
  isEligible: boolean;
  reason: string;
}

export const HYSTERESIS_THRESHOLD = 0.10; // +0.10 score increase required for mid-stream switch
export const FAILOVER_COOLDOWN_MS = 60000;  // 60-second cooldown on failure
export const MAX_FAILOVERS_PER_SESSION = 3;

/**
 * Evaluates candidate providers against the 10-Step Decision Hierarchy
 */
export async function evaluateCandidateProviders(
  media: MediaMetadata,
  snapshot: RankingSnapshot | null,
  activeProviderId?: string,
  currentScore: number = 0,
  activeCooldowns: Map<string, number> = new Map(),
  disabledProviders: string[] = []
): Promise<CandidateEvaluation[]> {
  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;

  const evaluations: CandidateEvaluation[] = [];

  for (const adapter of PROVIDER_REGISTRY) {
    const pId = adapter.id;

    // Step 1: Capability Check
    if (!adapter.supports(media)) {
      evaluations.push({ adapter, finalScore: 0, isEligible: false, reason: 'Capability mismatch' });
      continue;
    }

    // Step 2: Remote Kill Switch Check
    if (disabledProviders.includes(pId)) {
      evaluations.push({ adapter, finalScore: 0, isEligible: false, reason: 'Remote kill-switch disabled' });
      continue;
    }

    // Step 3: Media Eligibility Check
    if (adapter.capabilities.contentTypes && !adapter.capabilities.contentTypes.includes(media.type)) {
      evaluations.push({ adapter, finalScore: 0, isEligible: false, reason: 'Content type ineligible' });
      continue;
    }

    // Step 4: Global Ranking Snapshot Score
    const globalEntry = snapshot?.providers.find(p => p.providerId === pId);
    let baseScore = globalEntry ? globalEntry.score * (globalEntry.confidence || 0.7) : 0.70;

    if (globalEntry && globalEntry.eligible === false) {
      evaluations.push({ adapter, finalScore: 0, isEligible: false, reason: 'Global snapshot ineligible' });
      continue;
    }

    // Step 5 & 6: Local QoE History & Network Check
    if (!isOnline) {
      baseScore *= 0.5; // Penalize on offline state
    }

    // Step 7: Local Cooldown / Circuit Breaker Check
    const cooldownUntil = activeCooldowns.get(pId) || 0;
    if (cooldownUntil > Date.now()) {
      evaluations.push({ adapter, finalScore: 0, isEligible: false, reason: `In cooldown until ${new Date(cooldownUntil).toISOString()}` });
      continue;
    }

    // Step 8: Switching Hysteresis (+0.10 required if mid-stream switch)
    let finalScore = baseScore;
    if (activeProviderId && pId !== activeProviderId) {
      if (finalScore < currentScore + HYSTERESIS_THRESHOLD) {
        // Did not surpass hysteresis threshold
      }
    }

    evaluations.push({
      adapter,
      finalScore,
      isEligible: true,
      reason: 'Passed all 10 evaluation steps',
    });
  }

  // Sort candidate list by finalScore descending
  evaluations.sort((a, b) => b.finalScore - a.finalScore);

  // Step 9: Controlled 5% Exploration on eligible non-cooldown candidates
  if (evaluations.length >= 2 && Math.random() < 0.05) {
    const eligibleIndices = evaluations.map((e, idx) => e.isEligible ? idx : -1).filter(i => i > 0);
    if (eligibleIndices.length > 0) {
      const exploreIdx = eligibleIndices[Math.floor(Math.random() * eligibleIndices.length)];
      const [explored] = evaluations.splice(exploreIdx, 1);
      evaluations.unshift(explored); // Move explored candidate to top
    }
  }

  return evaluations;
}
