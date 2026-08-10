/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Adaptive Provider Selection Engine - Signal Normalizer & Stale Guard
 */

export interface EngineSignal {
  transactionId: string;
  providerId: string;
  type: 'connecting' | 'playing' | 'timeupdate' | 'stalled' | 'error' | 'ended';
  timestamp: number;
  currentTime?: number;
  duration?: number;
  errorDetails?: string;
}

export function parseIncomingWindowMessage(
  event: MessageEvent,
  activeTransactionId: string,
  activeProviderId: string,
  tmdbId: number
): EngineSignal | null {
  if (!event || !event.data) return null;

  const rawOrigin = event.origin || '';
  const rawData = event.data;

  // Unwrap shield wrappers if present
  const isShielded = rawData?.source === 'hprime_player_shield';
  const trueOrigin = isShielded ? rawData.origin : rawOrigin;
  const payload = isShielded ? rawData.data : rawData;

  if (!payload) return null;

  // Parse JSON if needed
  let data = payload;
  if (typeof payload === 'string') {
    if (!payload.startsWith('{') && !payload.startsWith('[')) return null;
    try { data = JSON.parse(payload); } catch { return null; }
  }

  // Stale Guard: If transactionId attached to event data doesn't match, ignore immediately
  if (data?.transactionId && data.transactionId !== activeTransactionId) {
    return null;
  }

  const signal: EngineSignal = {
    transactionId: activeTransactionId,
    providerId: activeProviderId,
    type: 'timeupdate',
    timestamp: Date.now(),
  };

  // 1. Timeupdate & Duration Parsing
  let extractedTime: number | undefined;
  let extractedDuration: number | undefined;

  if (data?.type === 'PLAYER_EVENT' && data?.data) {
    extractedTime = data.data.currentTime;
    extractedDuration = data.data.duration;
  } else if (typeof data?.currentTime === 'number') {
    extractedTime = data.currentTime;
    extractedDuration = data.duration;
  } else if (typeof data?.timestamp === 'number') {
    extractedTime = data.timestamp;
    extractedDuration = data.duration;
  }

  if (typeof extractedTime === 'number' && !isNaN(extractedTime)) signal.currentTime = extractedTime;
  if (typeof extractedDuration === 'number' && !isNaN(extractedDuration)) signal.duration = extractedDuration;

  // 2. Event Type Disambiguation
  const eventName = (data?.type === 'PLAYER_EVENT' ? data?.data?.event : data?.type || data?.event || '').toString().toLowerCase();

  if (eventName === 'playing' || eventName === 'play') {
    signal.type = 'playing';
  } else if (eventName === 'stalled' || eventName === 'waiting' || eventName === 'buffering') {
    signal.type = 'stalled';
  } else if (eventName === 'error' || data?.type === 'error' || data?.error) {
    signal.type = 'error';
    signal.errorDetails = typeof data?.error === 'string' ? data.error : JSON.stringify(data?.error || data);
  } else if (eventName === 'ended' || data?.type === 'ended') {
    signal.type = 'ended';
  }

  return signal;
}
