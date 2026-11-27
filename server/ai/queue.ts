/**
 * Global Call Queue and Rate Limit Manager for Gemini API calls.
 * Ensures free tier calls stay within RPM quotas with backoff and status tracking.
 */

export interface RateLimitStatus {
  isWaiting: boolean;
  message: string;
  retryAfterSeconds: number;
  activeRequests: number;
  totalQueued: number;
}

class CallQueueManager {
  private queue: Array<() => Promise<void>> = [];
  private isProcessing = false;
  private lastRequestTime = 0;
  private minIntervalMs = 1500; // 1.5s delay between requests to stay within free tier limits
  private backoffUntil = 0;
  private rateLimitMessage = "";
  private activeCount = 0;

  getStatus(): RateLimitStatus {
    const now = Date.now();
    const isWaiting = this.backoffUntil > now;
    const retryAfterSeconds = isWaiting ? Math.ceil((this.backoffUntil - now) / 1000) : 0;

    return {
      isWaiting,
      message: isWaiting ? this.rateLimitMessage : "Idle / Operating normally",
      retryAfterSeconds,
      activeRequests: this.activeCount,
      totalQueued: this.queue.length,
    };
  }

  setRateLimitBackoff(delayMs: number, reason: string) {
    this.backoffUntil = Date.now() + delayMs;
    this.rateLimitMessage = `Waiting for rate limit: pausing requests for ${(delayMs / 1000).toFixed(1)}s (${reason})`;
    console.warn(`[Queue] ${this.rateLimitMessage}`);
  }

  async enqueue<T>(operation: () => Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      this.queue.push(async () => {
        try {
          this.activeCount++;
          const result = await operation();
          resolve(result);
        } catch (err) {
          reject(err);
        } finally {
          this.activeCount--;
        }
      });

      this.processQueue();
    });
  }

  private async processQueue() {
    if (this.isProcessing) return;
    this.isProcessing = true;

    while (this.queue.length > 0) {
      const now = Date.now();

      // Check if we are currently backing off due to a 429
      if (this.backoffUntil > now) {
        const waitMs = this.backoffUntil - now;
        await new Promise((r) => setTimeout(r, Math.min(waitMs, 1000)));
        continue;
      }

      // Check minimum interval between requests
      const timeSinceLast = now - this.lastRequestTime;
      if (timeSinceLast < this.minIntervalMs) {
        await new Promise((r) => setTimeout(r, this.minIntervalMs - timeSinceLast));
      }

      const task = this.queue.shift();
      if (task) {
        this.lastRequestTime = Date.now();
        await task();
      }
    }

    this.isProcessing = false;
  }
}

export const globalAiQueue = new CallQueueManager();
