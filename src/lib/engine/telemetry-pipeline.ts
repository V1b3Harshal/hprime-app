/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Adaptive Provider Selection Engine - Batched Idempotent Telemetry Pipeline
 */

export interface TelemetryEvent {
  eventId: string;        // Idempotency key
  sessionId: string;
  transactionId: string;
  providerId: string;
  eventType: 'started' | 'ttff' | 'stalled' | 'failover' | 'error' | 'ended' | 'feedback';
  timestamp: number;
  engineVersion: string;
  metrics?: Record<string, any>;
}

class TelemetryBatchPipeline {
  private queue: TelemetryEvent[] = [];
  private sessionId: string;
  private timer: any = null;
  private endpointUrl: string = 'https://engine.hprime.xyz/api/v1/telemetry';

  constructor() {
    this.sessionId = `sess_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    this.startPeriodicFlush();
  }

  public track(event: Omit<TelemetryEvent, 'eventId' | 'sessionId' | 'timestamp' | 'engineVersion'>): void {
    const fullEvent: TelemetryEvent = {
      ...event,
      eventId: `evt_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
      sessionId: this.sessionId,
      timestamp: Date.now(),
      engineVersion: 'v9.0.0',
    };

    // Sampling Logic: Fatal errors, failovers, feedback -> 100%. Healthy play -> 10% sampled.
    if (event.eventType === 'stalled' && Math.random() > 0.10) {
      return; // Sample out minor timeupdate / stall heartbeats
    }

    this.queue.push(fullEvent);

    if (this.queue.length >= 10) {
      this.flush();
    }
  }

  public async flush(): Promise<void> {
    if (this.queue.length === 0) return;
    const batch = [...this.queue];
    this.queue = [];

    try {
      if (typeof window !== 'undefined' && typeof window.fetch === 'function') {
        await fetch(this.endpointUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ batch, schemaVersion: 1 }),
        });
      }
    } catch {
      // Re-queue events on fetch failure for retries (idempotency key prevents double counting)
      this.queue = [...batch, ...this.queue].slice(0, 50); // Cap queue size at 50
    }
  }

  private startPeriodicFlush(): void {
    if (typeof window !== 'undefined') {
      this.timer = setInterval(() => this.flush(), 30000); // Flush every 30 seconds
    }
  }
}

export const telemetryPipeline = new TelemetryBatchPipeline();
