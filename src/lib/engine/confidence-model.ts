/**
 * Adaptive Provider Selection Engine - Confidence Model & Bayesian Smoothing
 */

/**
 * Calculates sample confidence score: Confidence = 1 - exp(-sampleCount / 20)
 * 1 sample -> ~0.05
 * 10 samples -> ~0.39
 * 20 samples -> ~0.63
 * 50 samples -> ~0.92
 */
export function calculateConfidence(sampleCount: number): number {
  if (sampleCount <= 0) return 0;
  return 1 - Math.exp(-sampleCount / 20);
}

/**
 * Applies Bayesian smoothing with baseline prior score
 */
export function applyConfidenceWeight(
  rawScore: number,
  sampleCount: number,
  baselinePrior: number = 0.70
): number {
  const confidence = calculateConfidence(sampleCount);
  return baselinePrior * (1 - confidence) + rawScore * confidence;
}
