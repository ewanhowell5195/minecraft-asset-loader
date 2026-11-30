import { encoder, decoder } from "./util.js"
import { nodeModules } from "./node.js"

async function swallow(fn) {
  try {
    return await fn()
  } catch {
    return undefined
  }
}

function toBytes(value) {
  if (value instanceof Uint8Array) return value
  if (value instanceof ArrayBuffer) return new Uint8Array(value)
  if (ArrayBuffer.isView(value)) return new Uint8Array(value.buffer, value.byteOffset, value.byteLength)
  throw new TypeError("cacheAPI.read must return bytes")
}

function apiBackend(api) {
  return {
    async get(store, key) {
      const value = await api.read?.(store + "/" + key)
      if (value == null) return undefined
      const bytes = toBytes(value)
      return store === "meta" ? JSON.parse(decoder.decode(bytes)) : bytes
    },
    async set(store, key, value) {
      await api.write?.(store + "/" + key, store === "meta" ? encoder.encode(JSON.stringify(value)) : value)
    },
    async delete(store, key) {
      await api.delete?.(store + "/" + key)
    },
    async list() {
      const out = await api.list?.()
      return out == null ? undefined : Array.from(out, f => ({ key: String(f.key), size: Number(f.size) || 0 }))
    },
    async clear() {
      await api.clear?.()
    },
    async setMaxSize() {}
  }
}

function builtinBackend(dir, maxSize, key) {
  let impl
  async function open() {
    const found = await nodeModules()
    if (found) return new (await import("./cache.js")).FileCache(found, dir, { maxSize, key })
    return new (await import("./opfs-cache.js")).OpfsCache(dir, { maxSize, key })
  }
  const load = () => impl ??= open()
  load().catch(() => {})
  return {
    get: async (store, key) => (await load()).get(store, key),
    set: async (store, key, value) => (await load()).set(store, key, value),
    delete: async (store, key) => (await load()).delete(store, key),
    list: async () => (await load()).list(),
    clear: async () => (await load()).clear(),
    setMaxSize: async size => (await load()).setMaxSize(size)
  }
}

export function createStore({ cacheAPI, cacheDir, cacheSize, cacheKey } = {}) {
  const backend = cacheAPI ? apiBackend(cacheAPI) : builtinBackend(cacheDir, cacheSize, cacheKey)
  return {
    get: (store, key) => swallow(() => backend.get(store, key)),
    set: (store, key, value) => swallow(() => backend.set(store, key, value)),
    delete: (store, key) => swallow(() => backend.delete(store, key)),
    list: async () => (await swallow(() => backend.list())) ?? null,
    clear: () => swallow(() => backend.clear()),
    setMaxSize: size => swallow(() => backend.setMaxSize(size))
  }
}
