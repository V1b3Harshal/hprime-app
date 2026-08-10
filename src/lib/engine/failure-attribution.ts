/**
 * Adaptive Provider Selection Engine - Failure Attribution Layer
 */

export type FailureAttribution =
  | 'provider'      // Proven provider issue (404, stream syntax error, media playback error)
  | 'network'       // User's connection dropped (!navigator.onLine)
  | 'integration'   // Browser security restriction / CORS policy issue
  | 'player'        // Decoder crash or local media API error
  | 'unknown';

export interface AttributionResult {
  attribution: FailureAttribution;
  confidence: number; // 0.0 to 1.0
  reason: string;
  penalizeProvider: boolean;
}

export function attributeFailure(
  errorSignal: string | undefined,
  isOnline: boolean = typeof navigator !== 'undefined' ? navigator.onLine : true,
  supportsTelemetry: boolean = true
): AttributionResult {
  // 1. User Offline Check
  if (!isOnline) {
    return {
      attribution: 'network',
      confidence: 0.95,
      reason: 'User device network is offline (navigator.onLine === false)',
      penalizeProvider: false,
    };
  }

  const errStr = (errorSignal || '').toLowerCase();

  // 2. Integration / CORS Check
  if (errStr.includes('cors') || errStr.includes('origin') || errStr.includes('blocked by client')) {
    return {
      attribution: 'integration',
      confidence: 0.85,
      reason: 'Cross-origin or client security policy blocked embed resource',
      penalizeProvider: false,
    };
  }

  // 3. Provider Stream Errors (404, Media decode error, null stream)
  if (errStr.includes('404') || errStr.includes('not found') || errStr.includes('hls') || errStr.includes('media_err') || errStr.includes('manifest')) {
    return {
      attribution: 'provider',
      confidence: 0.90,
      reason: 'Stream manifest or video segment returned 404 / media decode error',
      penalizeProvider: true,
    };
  }

  // 4. Missing Telemetry Signal (if provider doesn't support telemetry, do not penalize)
  if (!supportsTelemetry) {
    return {
      attribution: 'unknown',
      confidence: 0.30,
      reason: 'Provider does not support postMessage telemetry signals',
      penalizeProvider: false,
    };
  }

  // Default fallback
  return {
    attribution: 'provider',
    confidence: 0.60,
    reason: 'Generic playback stream error event emitted',
    penalizeProvider: true,
  };
}
