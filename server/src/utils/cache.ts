import NodeCache from 'node-cache';

type CacheKey = string;

class CacheService {
  private cache: NodeCache;

  constructor() {
    this.cache = new NodeCache({ stdTTL: 300, checkperiod: 60 });
  }

  // Default TTL: 5 minutes
  set(key: CacheKey, value: any, ttlSeconds: number = 300): void {
    this.cache.set(key, value, ttlSeconds);
  }

  get(key: CacheKey): any | null {
    const value = this.cache.get(key);
    return value === undefined ? null : value;
  }

  del(key: CacheKey): void {
    this.cache.del(key);
  }

  // Clear keys matching a pattern (e.g. "papers:*")
  clearPattern(pattern: string): void {
    const regex = new RegExp(pattern);
    const keys = this.cache.keys();
    keys.forEach(key => {
      if (regex.test(key)) {
        this.cache.del(key);
      }
    });
  }

  flush(): void {
    this.cache.flushAll();
  }
}

export const cache = new CacheService();
