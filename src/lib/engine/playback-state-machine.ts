/**
 * Adaptive Provider Selection Engine - Authoritative Playback State Machine
 */

export type PlaybackState =
  | 'IDLE'
  | 'CONNECTING'
  | 'PLAYING'
  | 'RECOVERING'
  | 'DEGRADED'
  | 'FAILED'
  | 'FAILOVER';

export interface StateMachineContext {
  activeTransactionId: string;
  providerId: string;
  state: PlaybackState;
  connectStartTime: number;
  ttffMs?: number;
  stallCount: number;
  lastStallTime?: number;
  consecutiveFailovers: number;
}

export type StateChangeCallback = (ctx: StateMachineContext, previousState: PlaybackState) => void;

export class PlaybackStateMachine {
  private ctx: StateMachineContext;
  private listeners: StateChangeCallback[] = [];

  constructor(transactionId: string, providerId: string) {
    this.ctx = {
      activeTransactionId: transactionId,
      providerId,
      state: 'IDLE',
      connectStartTime: Date.now(),
      stallCount: 0,
      consecutiveFailovers: 0,
    };
  }

  public getContext(): Readonly<StateMachineContext> {
    return { ...this.ctx };
  }

  public subscribe(cb: StateChangeCallback): () => void {
    this.listeners.push(cb);
    return () => {
      this.listeners = this.listeners.filter(l => l !== cb);
    };
  }

  public transitionTo(newState: PlaybackState): void {
    if (this.ctx.state === newState) return;
    const prevState = this.ctx.state;
    this.ctx.state = newState;

    if (newState === 'PLAYING' && !this.ctx.ttffMs) {
      this.ctx.ttffMs = Date.now() - this.ctx.connectStartTime;
    }

    this.listeners.forEach(cb => cb({ ...this.ctx }, prevState));
  }

  public handleSignal(type: 'playing' | 'timeupdate' | 'stalled' | 'error' | 'ended'): void {
    switch (type) {
      case 'playing':
        if (this.ctx.state === 'CONNECTING' || this.ctx.state === 'RECOVERING' || this.ctx.state === 'IDLE') {
          this.transitionTo('PLAYING');
        }
        break;
      case 'timeupdate':
        if (this.ctx.state === 'CONNECTING' || this.ctx.state === 'RECOVERING') {
          this.transitionTo('PLAYING');
        }
        break;
      case 'stalled':
        this.ctx.stallCount += 1;
        this.ctx.lastStallTime = Date.now();
        if (this.ctx.state === 'PLAYING') {
          this.transitionTo('RECOVERING');
        } else if (this.ctx.state === 'RECOVERING' && this.ctx.stallCount >= 3) {
          this.transitionTo('DEGRADED');
        }
        break;
      case 'error':
        this.transitionTo('FAILED');
        break;
      case 'ended':
        this.transitionTo('IDLE');
        break;
    }
  }

  public reset(transactionId: string, providerId: string, consecutiveFailovers: number = 0): void {
    this.ctx = {
      activeTransactionId: transactionId,
      providerId,
      state: 'IDLE',
      connectStartTime: Date.now(),
      stallCount: 0,
      consecutiveFailovers,
    };
  }
}
