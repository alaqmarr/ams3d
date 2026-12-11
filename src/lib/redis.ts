import Redis from "ioredis";

interface MemoryEntry {
  value: string;
  expiresAt: number;
}

const MAX_FALLBACK_ENTRIES = 500;
const memoryFallback = new Map<string, MemoryEntry>();

const globalForRedis = globalThis as unknown as {
  __ams3dRedis?: Redis | null;
  __ams3dRedisStatus?: "connected" | "fallback";
};

function getRedisClient(): Redis | null {
  if (globalForRedis.__ams3dRedis !== undefined) {
    return globalForRedis.__ams3dRedis;
  }

  const redisUrl = process.env.REDIS_URL || "redis://127.0.0.1:6379";

  try {
    const client = new Redis(redisUrl, {
      maxRetriesPerRequest: 1,
      connectTimeout: 1200,
      enableOfflineQueue: false,
      lazyConnect: true,
      retryStrategy(times) {
        if (times > 2) return null;
        return 500;
      },
    });

    client.on("ready", () => {
      globalForRedis.__ams3dRedisStatus = "connected";
    });

    client.on("error", () => {
      globalForRedis.__ams3dRedisStatus = "fallback";
    });

    client.on("close", () => {
      globalForRedis.__ams3dRedisStatus = "fallback";
    });

    client.connect().catch(() => {
      globalForRedis.__ams3dRedisStatus = "fallback";
    });

    globalForRedis.__ams3dRedis = client;
    globalForRedis.__ams3dRedisStatus = "fallback";
    return client;
  } catch {
    globalForRedis.__ams3dRedis = null;
    globalForRedis.__ams3dRedisStatus = "fallback";
    return null;
  }
}

function setFallback(key: string, value: string, ttlSeconds: number) {
  if (memoryFallback.size >= MAX_FALLBACK_ENTRIES) {
    const firstKey = memoryFallback.keys().next().value;
    if (firstKey) memoryFallback.delete(firstKey);
  }
  memoryFallback.set(key, {
    value,
    expiresAt: Date.now() + ttlSeconds * 1000,
  });
}

function getFallback(key: string): string | null {
  const entry = memoryFallback.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    memoryFallback.delete(key);
    return null;
  }
  return entry.value;
}

export async function cacheGet<T>(key: string): Promise<T | null> {
  const fullKey = `ams3d:${key}`;
  const client = getRedisClient();

  if (client && client.status === "ready") {
    try {
      const raw = await client.get(fullKey);
      if (raw) return JSON.parse(raw) as T;
      return null;
    } catch {
      // Fallback below
    }
  }

  // When Go routes run alongside Node SSR without shared Redis, avoid reading
  // process-local memoryFallback for shared app keys so mutations made by Go
  // handlers never look stale in Node Server Components.
  if (!key.startsWith("rl:")) {
    return null;
  }

  const fallbackRaw = getFallback(fullKey);
  if (!fallbackRaw) return null;
  try {
    return JSON.parse(fallbackRaw) as T;
  } catch {
    return null;
  }
}

export async function cacheSet(
  key: string,
  value: unknown,
  ttlSeconds = 300
): Promise<void> {
  const fullKey = `ams3d:${key}`;
  const serialized = JSON.stringify(value);
  if (key.startsWith("rl:")) {
    setFallback(fullKey, serialized, ttlSeconds);
  }

  const client = getRedisClient();
  if (client && client.status === "ready") {
    try {
      await client.set(fullKey, serialized, "EX", ttlSeconds);
    } catch {
      // Memory fallback already populated
    }
  }
}

export async function cacheDel(key: string): Promise<void> {
  const fullKey = `ams3d:${key}`;
  memoryFallback.delete(fullKey);

  const client = getRedisClient();
  if (client && client.status === "ready") {
    try {
      await client.del(fullKey);
    } catch {
      // Ignore
    }
  }
}

export async function cacheInvalidatePrefix(prefix: string): Promise<void> {
  const fullPrefix = `ams3d:${prefix}`;
  for (const key of memoryFallback.keys()) {
    if (key.startsWith(fullPrefix)) {
      memoryFallback.delete(key);
    }
  }

  const client = getRedisClient();
  if (client && client.status === "ready") {
    try {
      let cursor = "0";
      do {
        const [nextCursor, keys] = await client.scan(
          cursor,
          "MATCH",
          `${fullPrefix}*`,
          "COUNT",
          100
        );
        cursor = nextCursor;
        if (keys.length > 0) {
          await client.del(...keys);
        }
      } while (cursor !== "0");
    } catch {
      // Ignore
    }
  }
}

export async function cacheFlushApp(): Promise<void> {
  memoryFallback.clear();
  await cacheInvalidatePrefix("");
}

export async function rateLimitCheck(
  identifier: string,
  limit: number,
  windowSeconds: number
): Promise<{ allowed: boolean; remaining: number }> {
  const fullKey = `ams3d:rl:${identifier}`;
  const client = getRedisClient();

  if (client && client.status === "ready") {
    try {
      const count = await client.incr(fullKey);
      if (count === 1) {
        await client.expire(fullKey, windowSeconds);
      }
      return {
        allowed: count <= limit,
        remaining: Math.max(0, limit - count),
      };
    } catch {
      // Fallback below
    }
  }

  const existing = getFallback(fullKey);
  const current = existing ? Number(existing) + 1 : 1;
  setFallback(fullKey, String(current), windowSeconds);
  return {
    allowed: current <= limit,
    remaining: Math.max(0, limit - current),
  };
}

export interface RedisHealth {
  mode: "redis" | "memory_fallback";
  usedMemoryBytes: number;
  usedMemoryHuman: string;
  maxMemoryBytes: number;
  maxMemoryHuman: string;
  keyCount: number;
}

export async function getRedisHealth(): Promise<RedisHealth> {
  const client = getRedisClient();
  const budgetBytes = 50 * 1024 * 1024;

  if (client && client.status === "ready") {
    try {
      const info = await client.info("memory");
      const usedMatch = info.match(/used_memory:(\d+)/);
      const maxMatch = info.match(/maxmemory:(\d+)/);
      const usedHumanMatch = info.match(/used_memory_human:([^\r\n]+)/);
      const maxHumanMatch = info.match(/maxmemory_human:([^\r\n]+)/);
      const dbSize = await client.dbsize();

      const usedMemoryBytes = usedMatch ? Number(usedMatch[1]) : 0;
      const maxMemoryBytes =
        maxMatch && Number(maxMatch[1]) > 0 ? Number(maxMatch[1]) : budgetBytes;

      return {
        mode: "redis",
        usedMemoryBytes,
        usedMemoryHuman: usedHumanMatch ? usedHumanMatch[1].trim() : "0B",
        maxMemoryBytes,
        maxMemoryHuman:
          maxHumanMatch && maxHumanMatch[1].trim() !== "0B"
            ? maxHumanMatch[1].trim()
            : "50.00M",
        keyCount: dbSize,
      };
    } catch {
      // Fall through to memory fallback stats
    }
  }

  return {
    mode: "memory_fallback",
    usedMemoryBytes: memoryFallback.size * 512,
    usedMemoryHuman: `${((memoryFallback.size * 512) / 1024).toFixed(1)}K`,
    maxMemoryBytes: budgetBytes,
    maxMemoryHuman: "50.00M",
    keyCount: memoryFallback.size,
  };
}
