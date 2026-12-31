interface RateEntry {
  count: number;
  resetAt: number;
}

const ipAttempts = new Map<string, RateEntry>();

const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_IP_ATTEMPTS = 20;

export const MAX_ACCOUNT_FAILED_ATTEMPTS = 5;
export const ACCOUNT_LOCK_MINUTES = 15;

export function checkIpRateLimit(key: string): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  const now = Date.now();
  const entry = ipAttempts.get(key);

  if (!entry || now > entry.resetAt) {
    ipAttempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (entry.count >= MAX_IP_ATTEMPTS) {
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil((entry.resetAt - now) / 1000),
    };
  }

  entry.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

export function isAccountLocked(lockedUntil: string | null): boolean {
  if (!lockedUntil) return false;
  return new Date(lockedUntil).getTime() > Date.now();
}

export function computeLockoutUpdate(currentFailedAttempts: number): {
  failed_login_attempts: number;
  locked_until: string | null;
} {
  const nextCount = currentFailedAttempts + 1;
  if (nextCount >= MAX_ACCOUNT_FAILED_ATTEMPTS) {
    const lockUntil = new Date(
      Date.now() + ACCOUNT_LOCK_MINUTES * 60 * 1000
    ).toISOString();
    return {
      failed_login_attempts: nextCount,
      locked_until: lockUntil,
    };
  }
  return {
    failed_login_attempts: nextCount,
    locked_until: null,
  };
}
