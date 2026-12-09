package cache

import (
	"context"
	"encoding/json"
	"fmt"
	"os"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/redis/go-redis/v9"
)

const keyPrefix = "ams3d:"

var (
	clientOnce sync.Once
	redisCli   *redis.Client

	rlMu       sync.Mutex
	rlFallback = make(map[string]rlEntry)

	reUsedMem  = regexp.MustCompile(`used_memory:(\d+)`)
	reMaxMem   = regexp.MustCompile(`maxmemory:(\d+)`)
	reUsedHum  = regexp.MustCompile(`used_memory_human:([^\r\n]+)`)
	reMaxHum   = regexp.MustCompile(`maxmemory_human:([^\r\n]+)`)
)

type rlEntry struct {
	count     int
	expiresAt time.Time
}

// Health matches RedisHealth from src/lib/redis.ts.
type Health struct {
	Mode            string `json:"mode"`
	UsedMemoryBytes int64  `json:"usedMemoryBytes"`
	UsedMemoryHuman string `json:"usedMemoryHuman"`
	MaxMemoryBytes  int64  `json:"maxMemoryBytes"`
	MaxMemoryHuman  string `json:"maxMemoryHuman"`
	KeyCount        int64  `json:"keyCount"`
}

func getClient() *redis.Client {
	clientOnce.Do(func() {
		redisURL := strings.TrimSpace(os.Getenv("REDIS_URL"))
		if redisURL == "" {
			redisURL = "redis://127.0.0.1:6379"
		}
		opt, err := redis.ParseURL(redisURL)
		if err != nil {
			opt = &redis.Options{Addr: "127.0.0.1:6379"}
		}
		opt.DialTimeout = 1200 * time.Millisecond
		opt.ReadTimeout = 1200 * time.Millisecond
		opt.WriteTimeout = 1200 * time.Millisecond
		opt.MaxRetries = 1
		redisCli = redis.NewClient(opt)
	})
	return redisCli
}

func isReady(ctx context.Context, c *redis.Client) bool {
	if c == nil {
		return false
	}
	cctx, cancel := context.WithTimeout(ctx, 600*time.Millisecond)
	defer cancel()
	return c.Ping(cctx).Err() == nil
}

// Get retrieves and decodes a cached JSON entry from Redis.
func Get[T any](ctx context.Context, key string) (T, bool) {
	var zero T
	c := getClient()
	raw, err := c.Get(ctx, keyPrefix+key).Result()
	if err != nil || raw == "" {
		return zero, false
	}
	var out T
	if err := json.Unmarshal([]byte(raw), &out); err != nil {
		return zero, false
	}
	return out, true
}

// Set stores a JSON-serialized entry in Redis with TTL.
func Set(ctx context.Context, key string, val any, ttl time.Duration) {
	data, err := json.Marshal(val)
	if err != nil {
		return
	}
	c := getClient()
	cctx, cancel := context.WithTimeout(ctx, 800*time.Millisecond)
	defer cancel()
	_ = c.Set(cctx, keyPrefix+key, string(data), ttl).Err()
}

// Del deletes a single cache key.
func Del(ctx context.Context, key string) {
	c := getClient()
	cctx, cancel := context.WithTimeout(ctx, 800*time.Millisecond)
	defer cancel()
	_ = c.Del(cctx, keyPrefix+key).Err()
}

// InvalidatePrefix scans and removes keys starting with prefix.
func InvalidatePrefix(ctx context.Context, prefix string) {
	c := getClient()
	cctx, cancel := context.WithTimeout(ctx, 1500*time.Millisecond)
	defer cancel()
	pattern := keyPrefix + prefix + "*"
	var cursor uint64
	for {
		keys, next, err := c.Scan(cctx, cursor, pattern, 100).Result()
		if err != nil {
			return
		}
		if len(keys) > 0 {
			_ = c.Del(cctx, keys...).Err()
		}
		cursor = next
		if cursor == 0 {
			break
		}
	}
}

// FlushApp clears all ams3d:* keys from Redis.
func FlushApp(ctx context.Context) {
	InvalidatePrefix(ctx, "")
}

// RateLimitCheck enforces fixed-window rate limits via Redis with local memory fallback.
func RateLimitCheck(ctx context.Context, identifier string, limit int, windowSeconds int) (bool, int) {
	fullKey := keyPrefix + "rl:" + identifier
	c := getClient()
	cctx, cancel := context.WithTimeout(ctx, 800*time.Millisecond)
	defer cancel()

	if count, err := c.Incr(cctx, fullKey).Result(); err == nil {
		if count == 1 {
			_ = c.Expire(cctx, fullKey, time.Duration(windowSeconds)*time.Second).Err()
		}
		rem := limit - int(count)
		if rem < 0 {
			rem = 0
		}
		return int(count) <= limit, rem
	}

	rlMu.Lock()
	defer rlMu.Unlock()
	now := time.Now()
	if len(rlFallback) > 1000 {
		for k, v := range rlFallback {
			if now.After(v.expiresAt) {
				delete(rlFallback, k)
			}
		}
	}
	entry, ok := rlFallback[fullKey]
	if !ok || now.After(entry.expiresAt) {
		rlFallback[fullKey] = rlEntry{
			count:     1,
			expiresAt: now.Add(time.Duration(windowSeconds) * time.Second),
		}
		return 1 <= limit, max(0, limit-1)
	}
	entry.count++
	rlFallback[fullKey] = entry
	return entry.count <= limit, max(0, limit-entry.count)
}

// GetRedisHealth inspects Redis memory stats or returns fallback metrics.
func GetRedisHealth(ctx context.Context) Health {
	const budgetBytes int64 = 50 * 1024 * 1024
	c := getClient()
	if isReady(ctx, c) {
		cctx, cancel := context.WithTimeout(ctx, 1000*time.Millisecond)
		defer cancel()
		info, err := c.Info(cctx, "memory").Result()
		dbSize, _ := c.DBSize(cctx).Result()
		if err == nil {
			var used int64
			if m := reUsedMem.FindStringSubmatch(info); len(m) > 1 {
				used, _ = strconv.ParseInt(m[1], 10, 64)
			}
			maxMem := budgetBytes
			if m := reMaxMem.FindStringSubmatch(info); len(m) > 1 {
				if v, err := strconv.ParseInt(m[1], 10, 64); err == nil && v > 0 {
					maxMem = v
				}
			}
			usedHuman := "0B"
			if m := reUsedHum.FindStringSubmatch(info); len(m) > 1 {
				usedHuman = strings.TrimSpace(m[1])
			}
			maxHuman := "50.00M"
			if m := reMaxHum.FindStringSubmatch(info); len(m) > 1 {
				cand := strings.TrimSpace(m[1])
				if cand != "" && cand != "0B" {
					maxHuman = cand
				}
			}
			return Health{
				Mode:            "redis",
				UsedMemoryBytes: used,
				UsedMemoryHuman: usedHuman,
				MaxMemoryBytes:  maxMem,
				MaxMemoryHuman:  maxHuman,
				KeyCount:        dbSize,
			}
		}
	}

	rlMu.Lock()
	count := int64(len(rlFallback))
	rlMu.Unlock()
	return Health{
		Mode:            "memory_fallback",
		UsedMemoryBytes: count * 512,
		UsedMemoryHuman: fmt.Sprintf("%.1fK", float64(count*512)/1024.0),
		MaxMemoryBytes:  budgetBytes,
		MaxMemoryHuman:  "50.00M",
		KeyCount:        count,
	}
}
