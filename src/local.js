import { decoder } from "./util.js"

export function defaultMinecraftDir({ os, path, process }) {
  const platform = os.platform()
  if (platform === "win32") return path.join(process.env.APPDATA ??path.join(os.homedir(), "AppData", "Roaming"), ".minecraft")
  if (platform === "darwin") return path.join(os.homedir(), "Library", "Application Support", "minecraft")
  return path.join(os.homedir(), ".minecraft")
}

export class LocalInstall {
  constructor({ fs, path, crypto }, dir, store) {
    this.fs = fs
    this.path = path
    this.crypto = crypto
    this.dir = dir
    this.store = store
  }

  _sha1(bytes) {
    return this.crypto.createHash("sha1").update(bytes).digest("hex")
  }

  async _sha1File(file) {
    const hash = this.crypto.createHash("sha1")
    for await (const chunk of this.fs.createReadStream(file)) hash.update(chunk)
    return hash.digest("hex")
  }

  async object(hash) {
    try {
      const bytes = await this.fs.promises.readFile(this.path.join(this.dir, "assets", "objects", hash.slice(0, 2), hash))
      if (this._sha1(bytes) === hash) return bytes
    } catch {}
    return null
  }

  async index(id, hash) {
    if (!hash) return null
    try {
      const bytes = await this.fs.promises.readFile(this.path.join(this.dir, "assets", "indexes", id + ".json"))
      if (this._sha1(bytes) === hash) return JSON.parse(decoder.decode(bytes))
    } catch {}
    return null
  }

  async jar(id, client) {
    if (!client?.sha1) return null
    const file = this.path.join(this.dir, "versions", id, id + ".jar")
    try {
      const stat = await this.fs.promises.stat(file)
      if (client.size != null && stat.size !== client.size) return null
      const key = "local_jar_" + client.sha1
      const note = await this.store.get("meta", key)
      if (note?.size === stat.size && note.mtime === stat.mtimeMs) return file
      if (await this._sha1File(file) !== client.sha1) return null
      await this.store.set("meta", key, { size: stat.size, mtime: stat.mtimeMs })
      return file
    } catch {
      return null
    }
  }

  async read(file, start, end) {
    const handle = await this.fs.promises.open(file, "r")
    try {
      const bytes = new Uint8Array(end - start)
      const { bytesRead } = await handle.read(bytes, 0, bytes.length, start)
      if (bytesRead !== bytes.length) throw new Error("Short read")
      return bytes
    } finally {
      await handle.close()
    }
  }
}
