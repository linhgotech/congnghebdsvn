import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';

interface MemoryEntry {
  value: string;
  expiresAt: number | null;
}

@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private client: Redis | null = null;
  private isConnected = false;
  private readonly memoryStore = new Map<string, MemoryEntry>();

  constructor() {
    const redisUrl = process.env.REDIS_URL;
    if (redisUrl && process.env.NODE_ENV !== 'test' && process.env.USE_MEMORY_REDIS !== 'true') {
      try {
        this.client = new Redis(redisUrl, {
          lazyConnect: true,
          maxRetriesPerRequest: 1,
          enableOfflineQueue: false,
          ...(redisUrl.startsWith('rediss://') ? { tls: {} } : {}),
          retryStrategy: (times) => (times > 3 ? null : Math.min(times * 200, 1000)),
        });

        this.client.on('connect', () => {
          this.isConnected = true;
          this.logger.log('Connected to Redis');
        });
        this.client.on('error', (err) => {
          this.isConnected = false;
          this.logger.warn(`Redis fallback active (in-memory): ${err.message}`);
        });

        this.client.connect().catch(() => {
          this.isConnected = false;
        });
      } catch {
        this.client = null;
      }
    }
  }

  async setNxWithTtl(key: string, value: string, ttlSeconds: number): Promise<boolean> {
    if (this.client && this.isConnected) {
      try {
        const res = await this.client.set(key, value, 'EX', ttlSeconds, 'NX');
        return res === 'OK';
      } catch {
        this.isConnected = false;
      }
    }

    const now = Date.now();
    const existing = this.memoryStore.get(key);
    if (existing && (existing.expiresAt === null || existing.expiresAt > now)) {
      return false;
    }
    this.memoryStore.set(key, {
      value,
      expiresAt: now + ttlSeconds * 1000,
    });
    return true;
  }

  async get(key: string): Promise<string | null> {
    if (this.client && this.isConnected) {
      try {
        return await this.client.get(key);
      } catch {
        this.isConnected = false;
      }
    }
    const existing = this.memoryStore.get(key);
    if (!existing) return null;
    if (existing.expiresAt !== null && existing.expiresAt <= Date.now()) {
      this.memoryStore.delete(key);
      return null;
    }
    return existing.value;
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    if (this.client && this.isConnected) {
      try {
        if (ttlSeconds) {
          await this.client.set(key, value, 'EX', ttlSeconds);
        } else {
          await this.client.set(key, value);
        }
        return;
      } catch {
        this.isConnected = false;
      }
    }
    this.memoryStore.set(key, {
      value,
      expiresAt: ttlSeconds ? Date.now() + ttlSeconds * 1000 : null,
    });
  }

  async ping(): Promise<'PONG' | 'MEMORY_FALLBACK'> {
    if (this.client && this.isConnected) {
      try {
        const res = await this.client.ping();
        if (res === 'PONG') return 'PONG';
      } catch {
        this.isConnected = false;
      }
    }
    return 'MEMORY_FALLBACK';
  }

  clearMemory(): void {
    this.memoryStore.clear();
  }

  async onModuleDestroy() {
    if (this.client) {
      await this.client.quit().catch(() => undefined);
    }
  }
}
