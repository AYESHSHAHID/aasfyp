/**
 * AAS Rate Limiter & Spend Control (AAS-06)
 * ─────────────────────────────────────────
 * Token-bucket in-memory rate limiter with sliding expiration.
 * Protects orchestrator and resource-intensive endpoints from:
 *   - Accidental model token burnout
 *   - Denial of Wallet (DoW) attacks
 *   - Concurrent execution exhaustion
 */

interface RateLimitBucket {
  tokens: number;
  lastRefill: number;
}

interface RateLimitConfig {
  maxTokens: number;
  refillRatePerSec: number; // tokens added per second
}

// In-memory buckets: key -> RateLimitBucket
const userBuckets = new Map<string, RateLimitBucket>();
const orgBuckets = new Map<string, RateLimitBucket>();

// Active concurrent executions counter per org
const activeExecutionsPerOrg = new Map<string, number>();

// Configuration defaults
const USER_LIMIT: RateLimitConfig = {
  maxTokens: 10,           // burst up to 10 requests
  refillRatePerSec: 10 / 60, // 10 requests per minute
};

const ORG_LIMIT: RateLimitConfig = {
  maxTokens: 30,           // burst up to 30 requests
  refillRatePerSec: 30 / 60, // 30 requests per minute
};

const MAX_CONCURRENT_PER_ORG = 5;

// Periodically clean stale buckets (every 10 minutes) to avoid memory leaks
const STALE_BUCKET_TTL_MS = 60 * 60 * 1000; // 1 hour
let lastCleanup = Date.now();

function cleanupStaleBuckets(): void {
  const now = Date.now();
  if (now - lastCleanup < 10 * 60 * 1000) return;
  lastCleanup = now;

  userBuckets.forEach((bucket, key) => {
    if (now - bucket.lastRefill > STALE_BUCKET_TTL_MS) {
      userBuckets.delete(key);
    }
  });
  orgBuckets.forEach((bucket, key) => {
    if (now - bucket.lastRefill > STALE_BUCKET_TTL_MS) {
      orgBuckets.delete(key);
    }
  });
}

function checkBucket(
  buckets: Map<string, RateLimitBucket>,
  key: string,
  config: RateLimitConfig,
): { allowed: boolean; retryAfterSec?: number } {
  cleanupStaleBuckets();
  const now = Date.now();
  let bucket = buckets.get(key);

  if (!bucket) {
    bucket = { tokens: config.maxTokens - 1, lastRefill: now };
    buckets.set(key, bucket);
    return { allowed: true };
  }

  // Refill tokens
  const elapsedSec = (now - bucket.lastRefill) / 1000;
  bucket.tokens = Math.min(config.maxTokens, bucket.tokens + elapsedSec * config.refillRatePerSec);
  bucket.lastRefill = now;

  if (bucket.tokens >= 1) {
    bucket.tokens -= 1;
    return { allowed: true };
  }

  const missingTokens = 1 - bucket.tokens;
  const retryAfterSec = Math.ceil(missingTokens / config.refillRatePerSec);
  return { allowed: false, retryAfterSec };
}

export interface RateLimitResult {
  allowed: boolean;
  reason?: string;
  retryAfterSec?: number;
}

/**
 * Check if a request from userId in organizationId is within rate limits.
 */
export function checkOrchestratorRateLimit(
  organizationId: string,
  userId: string,
): RateLimitResult {
  // 1. Check concurrent executions per org
  const currentConcurrent = activeExecutionsPerOrg.get(organizationId) ?? 0;
  if (currentConcurrent >= MAX_CONCURRENT_PER_ORG) {
    return {
      allowed: false,
      reason: `Organization exceeded maximum concurrent agent operations (${MAX_CONCURRENT_PER_ORG}). Please wait for current tasks to finish.`,
      retryAfterSec: 5,
    };
  }

  // 2. Check per-user rate limit
  const userCheck = checkBucket(userBuckets, `user:${userId}`, USER_LIMIT);
  if (!userCheck.allowed) {
    return {
      allowed: false,
      reason: `User rate limit exceeded (max ${USER_LIMIT.maxTokens} ops/min).`,
      retryAfterSec: userCheck.retryAfterSec,
    };
  }

  // 3. Check per-org rate limit
  const orgCheck = checkBucket(orgBuckets, `org:${organizationId}`, ORG_LIMIT);
  if (!orgCheck.allowed) {
    return {
      allowed: false,
      reason: `Organization rate limit exceeded (max ${ORG_LIMIT.maxTokens} ops/min).`,
      retryAfterSec: orgCheck.retryAfterSec,
    };
  }

  return { allowed: true };
}

/**
 * Track start of an active execution.
 */
export function acquireExecutionSlot(organizationId: string): void {
  const current = activeExecutionsPerOrg.get(organizationId) ?? 0;
  activeExecutionsPerOrg.set(organizationId, current + 1);
}

/**
 * Release active execution slot when task completes or fails.
 */
export function releaseExecutionSlot(organizationId: string): void {
  const current = activeExecutionsPerOrg.get(organizationId) ?? 0;
  if (current <= 1) {
    activeExecutionsPerOrg.delete(organizationId);
  } else {
    activeExecutionsPerOrg.set(organizationId, current - 1);
  }
}
