/**
 * Adaptive Provider Selection Engine - QoE Model & Time-Decay Scoring
 */

import { MediaMetadata, ProviderCapabilities } from './provider-registry';
import { applyConfidenceWeight } from './confidence-model';

export interface ProviderMetrics {
  ttffMs?: number;
  stallCount: number;
  completionRate: number; // 0.0 to 1.0
  successRate: number;    // 0.0 to 1.0
  sampleCount: number;
  lastUpdatedAt: number;
}

/**
 * Calculates raw QoE score from startup, stability, completion, quality, and metadata affinity
 */
export function calculateRawQoEScore(
  metrics: ProviderMetrics,
  capabilities: ProviderCapabilities,
  media: MediaMetadata
): number {
  // 1. Startup Score (20%) - Target TTFF < 1500ms
  const ttff = metrics.ttffMs || 2500;
  const startupScore = Math.max(0, Math.min(1, 1 - (ttff - 800) / 3000));

  // 2. Stability Score (30%) - Based on stall count during session
  const stabilityScore = Math.max(0, 1 - metrics.stallCount * 0.25);

  // 3. Completion Score (20%)
  const completionScore = Math.max(0, Math.min(1, metrics.completionRate));

  // 4. Quality Score (15%)
  const qualityScore = capabilities.maxQuality === '4K' ? 1.0 : capabilities.maxQuality === '1080p' ? 0.9 : 0.75;

  // 5. Affinity Score (15%) - Matches language / dubs / subtitles
  let affinityScore = 0.8;
  const reqLang = (media.language || 'en').toLowerCase();
  if (capabilities.languages.includes(reqLang)) affinityScore += 0.15;
  if (capabilities.hasSubtitles) affinityScore += 0.05;
  affinityScore = Math.min(1.0, affinityScore);

  // Weighted Sum
  return (
    0.20 * startupScore +
    0.30 * stabilityScore +
    0.20 * completionScore +
    0.15 * qualityScore +
    0.15 * affinityScore
  );
}

/**
 * Applies exponential time decay to historical observations
 * Half-life = 7 days (604,800,000 ms)
 */
export function applyTimeDecay(rawScore: number, lastUpdatedAt: number): number {
  const ageMs = Date.now() - lastUpdatedAt;
  if (ageMs <= 0) return rawScore;
  const halfLifeMs = 7 * 24 * 60 * 60 * 1000;
  const decayFactor = Math.exp((-Math.LN2 * ageMs) / halfLifeMs);
  return rawScore * decayFactor + 0.70 * (1 - decayFactor);
}

/**
 * Calculates final Effective QoE Score with Time Decay & Confidence Smoothing
 */
export function getEffectiveQoEScore(
  metrics: ProviderMetrics,
  capabilities: ProviderCapabilities,
  media: MediaMetadata
): number {
  const raw = calculateRawQoEScore(metrics, capabilities, media);
  const decayed = applyTimeDecay(raw, metrics.lastUpdatedAt);
  return applyConfidenceWeight(decayed, metrics.sampleCount, 0.70);
}
