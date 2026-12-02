class WakeLockService {
  private sentinel: WakeLockSentinel | null = null;
  private pendingRequest: Promise<boolean> | null = null;
  private isEnabled = true;

  constructor() {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && this.isEnabled) {
          this.requestLock();
        }
      });
    }
  }

  public setEnabled(enabled: boolean) {
    this.isEnabled = enabled;
    if (!enabled) {
      this.releaseLock();
    } else {
      this.requestLock();
    }
  }

  public async requestLock(): Promise<boolean> {
    if (!this.isEnabled) return false;
    if (this.sentinel) return true;
    if (this.pendingRequest) return this.pendingRequest;
    if (!('wakeLock' in navigator)) return false;

    this.pendingRequest = (async () => {
      try {
        const sentinel = await navigator.wakeLock.request('screen');
        if (!this.isEnabled) {
          await sentinel.release();
          return false;
        }
        this.sentinel = sentinel;
        sentinel.addEventListener('release', () => {
          if (this.sentinel === sentinel) this.sentinel = null;
        });
        return true;
      } catch (err) {
        console.warn('Screen WakeLock tidak dapat diaktifkan:', err);
        return false;
      } finally {
        this.pendingRequest = null;
      }
    })();
    return this.pendingRequest;
  }

  public releaseLock(): void {
    if (this.sentinel) {
      this.sentinel.release().catch(() => {});
      this.sentinel = null;
    }
  }

  public isSupported(): boolean {
    return typeof navigator !== 'undefined' && 'wakeLock' in navigator;
  }
}

export const wakeLockService = new WakeLockService();
