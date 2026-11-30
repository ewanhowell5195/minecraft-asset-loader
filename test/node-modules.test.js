import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import zlib from "node:zlib"
import { createRequire } from "node:module"

const SRC = path.join(import.meta.dirname, "..", "src")

test("Node's modules are imported when there is no require", async () => {
  const { nodeModules } = await import("../src/node.js?imported")
  const node = await nodeModules()
  assert.equal(node.fs, fs)
  assert.equal(node.zlib, zlib)
})

test("a require function is used before import", async () => {
  const seen = []
  const nodeRequire = createRequire(import.meta.url)
  globalThis.require = name => {
    seen.push(name)
    return nodeRequire(name)
  }
  try {
    const { nodeModules } = await import("../src/node.js?required")
    const node = await nodeModules()
    assert.equal(node.fs, fs)
    assert.deepEqual(seen, ["node:fs", "node:path", "node:os", "node:crypto", "node:zlib", "node:process"])
  } finally {
    delete globalThis.require
  }
})

test("src never imports a Node module statically", async () => {
  for (const name of await fs.promises.readdir(SRC)) {
    const source = await fs.promises.readFile(path.join(SRC, name), "utf8")
    assert.ok(!/^\s*import\s[^(]*["']node:/m.test(source), name + " would break a bundle loaded outside Node")
  }
})
