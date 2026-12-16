// Almacén de salas. En Vercel usa Upstash Redis por REST (sin dependencias);
// en local, o si no hay credenciales, usa memoria del proceso.

export interface Store {
  kind: 'redis' | 'memory';
  get(key: string): Promise<string | null>;
  /** Crea la clave solo si no existe. `ttlSec = 0`: no caduca. */
  create(key: string, value: string, ttlSec: number): Promise<boolean>;
  /** Compare-and-set: escribe `next` solo si el valor actual es exactamente `prev`. */
  cas(key: string, prev: string, next: string, ttlSec: number): Promise<boolean>;
  del(key: string): Promise<void>;
  /** Suma `by` (1 si no se dice) y devuelve el total; la cuenta caduca a los `ttlSec` del primer incremento. */
  incr(key: string, ttlSec: number, by?: number): Promise<number>;
  /** Varias claves de una vez (null las que no hay). */
  mget(keys: string[]): Promise<(string | null)[]>;
}

const CAS_LUA = `if redis.call('GET', KEYS[1]) == ARGV[1] then if tonumber(ARGV[3]) > 0 then redis.call('SET', KEYS[1], ARGV[2], 'EX', tonumber(ARGV[3])) else redis.call('SET', KEYS[1], ARGV[2]) end return 1 else return 0 end`;
const INCR_LUA = `local by = tonumber(ARGV[2]) local n = redis.call('INCRBY', KEYS[1], by) if n == by then redis.call('EXPIRE', KEYS[1], tonumber(ARGV[1])) end return n`;

function redisStore(url: string, token: string): Store {
  const call = async (args: (string | number)[]) => {
    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
    });
    const json = (await res.json()) as { result?: unknown; error?: string };
    if (!res.ok || json.error) throw new Error(`redis: ${json.error ?? res.status}`);
    return json.result;
  };
  return {
    kind: 'redis',
    async get(key) {
      const r = await call(['GET', key]);
      return typeof r === 'string' ? r : null;
    },
    async create(key, value, ttl) {
      return (await call(ttl > 0 ? ['SET', key, value, 'EX', ttl, 'NX'] : ['SET', key, value, 'NX'])) === 'OK';
    },
    async cas(key, prev, next, ttl) {
      return Number(await call(['EVAL', CAS_LUA, 1, key, prev, next, ttl])) === 1;
    },
    async del(key) {
      await call(['DEL', key]);
    },
    async incr(key, ttl, by = 1) {
      return Number(await call(['EVAL', INCR_LUA, 1, key, ttl, by]));
    },
    async mget(keys) {
      if (!keys.length) return [];
      const r = (await call(['MGET', ...keys])) as unknown[];
      return r.map((x) => (typeof x === 'string' ? x : null));
    },
  };
}

type MemEntry = { value: string; expires: number };
const g = globalThis as unknown as { __rooms?: Map<string, MemEntry> };

function memoryStore(): Store {
  const map = (g.__rooms ??= new Map());
  const alive = (key: string) => {
    const e = map.get(key);
    if (!e) return undefined;
    if (e.expires < Date.now()) {
      map.delete(key);
      return undefined;
    }
    return e;
  };
  return {
    kind: 'memory',
    async get(key) {
      return alive(key)?.value ?? null;
    },
    async create(key, value, ttl) {
      if (alive(key)) return false;
      map.set(key, { value, expires: ttl > 0 ? Date.now() + ttl * 1000 : Infinity });
      return true;
    },
    async cas(key, prev, next, ttl) {
      const e = alive(key);
      if (!e || e.value !== prev) return false;
      map.set(key, { value: next, expires: ttl > 0 ? Date.now() + ttl * 1000 : Infinity });
      return true;
    },
    async del(key) {
      map.delete(key);
    },
    async incr(key, ttl, by = 1) {
      const e = alive(key);
      const n = (e ? Number(e.value) : 0) + by;
      map.set(key, { value: String(n), expires: e ? e.expires : Date.now() + ttl * 1000 });
      return n;
    },
    async mget(keys) {
      return keys.map((k) => alive(k)?.value ?? null);
    },
  };
}

let cached: Store | undefined;

export function getStore(): Store {
  if (cached) return cached;
  const env = (globalThis as any).process?.env ?? {};
  const url = env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL;
  const token = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN;
  cached = url && token ? redisStore(url, token) : memoryStore();
  return cached;
}

/** Solo para tests. */
export function setStore(s: Store | undefined) {
  cached = s;
}
