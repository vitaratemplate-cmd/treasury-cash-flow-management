// Verifies every language has the same files, keys and {{placeholders}} as the default language.
import fs from 'node:fs'
import path from 'node:path'
const cfg = JSON.parse(fs.readFileSync('src/config/locales.json', 'utf8'))
const root = 'src/locales'
const flat = (o, p = '', out = {}) => {
  for (const [k, v] of Object.entries(o)) {
    if (v && typeof v === 'object') flat(v, p + k + '.', out)
    else out[p + k] = String(v)
  }
  return out
}
const ph = (s) => [...s.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1]).sort().join(',')
const load = (code) => Object.fromEntries(fs.readdirSync(path.join(root, code)).filter((f) => f.endsWith('.json')).map((f) => [f, flat(JSON.parse(fs.readFileSync(path.join(root, code, f), 'utf8')))]))
const base = load(cfg.default)
let problems = 0
for (const { code } of cfg.available) {
  if (code === cfg.default) continue
  const d = load(code)
  for (const f of Object.keys(base)) {
    if (!d[f]) { console.log(`${code}: missing file ${f}`); problems++; continue }
    for (const k of Object.keys(base[f])) {
      if (!(k in d[f])) { console.log(`${code}/${f}: missing key ${k}`); problems++ }
      else if (ph(base[f][k]) !== ph(d[f][k])) { console.log(`${code}/${f}: placeholder mismatch in ${k}`); problems++ }
    }
    for (const k of Object.keys(d[f])) if (!(k in base[f])) { console.log(`${code}/${f}: extra key ${k}`); problems++ }
  }
  for (const f of Object.keys(d)) if (!base[f]) { console.log(`${code}: extra file ${f}`); problems++ }
}
console.log(problems ? `${problems} problem(s)` : 'Locales OK: same files, keys and placeholders in every language')
process.exit(problems ? 1 : 0)
