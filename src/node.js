import { isNode } from "./util.js"

let found

function requireModules() {
  try {
    return { fs: require("node:fs"), path: require("node:path"), os: require("node:os"), crypto: require("node:crypto"), zlib: require("node:zlib"), process: require("node:process") }
  } catch {
    return null
  }
}

async function importModules() {
  if (!isNode) return null
  try {
    const [fs, path, os, crypto, zlib, process] = await Promise.all([import("node:fs"), import("node:path"), import("node:os"), import("node:crypto"), import("node:zlib"), import("node:process")])
    return { fs: fs.default, path: path.default, os: os.default, crypto: crypto.default, zlib: zlib.default, process: process.default }
  } catch {
    return null
  }
}

async function load() {
  return requireModules() ?? importModules()
}

export function nodeModules() {
  return found ??= load()
}
