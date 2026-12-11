import { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from 'react'
import localesConfig from '../config/locales.json'

// All texts live in src/locales/<code>/<file>.json. A key is "<file>.<path>", for example t('common.save').
// Languages come from src/config/locales.json. Folders are found with import.meta.glob, so a deleted folder never breaks the build.
const APP_NAME = 'Reservoir'
type Dict = Record<string, any>
const modules = import.meta.glob('../locales/*/*.json', { eager: true }) as Record<string, { default: Dict }>

const dictionaries: Record<string, Dict> = {}
for (const [path, mod] of Object.entries(modules)) {
  const m = path.match(/\.\.\/locales\/([^/]+)\/([^/]+)\.json$/)
  if (!m) continue
  dictionaries[m[1]] ||= {}
  dictionaries[m[1]][m[2]] = mod.default
}

export interface Language {
  code: string
  name: string
  dir: 'ltr' | 'rtl'
}
export const languages: Language[] = (localesConfig.available as Language[]).filter((l) => dictionaries[l.code] || l.code === localesConfig.default)
export const defaultLanguage: string = localesConfig.default
const STORAGE_KEY = 'app.language'

const readStored = () => {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}
const has = (code: string | null | undefined) => !!code && languages.some((l) => l.code === code)

// First visit: the browser language when the app has it (exact, then same base language), else the default.
const detect = (): string => {
  const stored = readStored()
  if (has(stored)) return stored as string
  const prefs = typeof navigator !== 'undefined' ? navigator.languages || [navigator.language] : []
  for (const p of prefs) {
    if (has(p)) return p
    const base = p.split('-')[0].toLowerCase()
    const found = languages.find((l) => l.code.split('-')[0].toLowerCase() === base)
    if (found) return found.code
  }
  return defaultLanguage
}

let current = detect()
const listeners = new Set<() => void>()
const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
const applyDocument = () => {
  const l = languages.find((x) => x.code === current)
  document.documentElement.lang = current
  document.documentElement.dir = l?.dir || 'ltr'
}
applyDocument()
export const getLanguage = () => current
export const setLanguage = (code: string) => {
  if (!has(code) || code === current) return
  current = code
  try {
    localStorage.setItem(STORAGE_KEY, code)
  } catch {
    /* storage can be blocked */
  }
  applyDocument()
  listeners.forEach((f) => f())
}

const dig = (dict: Dict | undefined, key: string): any => {
  if (!dict) return undefined
  const [file, ...rest] = key.split('.')
  return rest.reduce((o: any, k) => (o == null ? o : o[k]), dict[file])
}
const lookup = (key: string) => {
  const v = dig(dictionaries[current], key)
  return v !== undefined && v !== null ? v : dig(dictionaries[defaultLanguage], key)
}
const fill = (text: string, params: Record<string, any>) =>
  text.replace(/\{\{\s*(\w+)\s*\}\}/g, (_all, name) => {
    if (name === 'app_name') return APP_NAME
    return params[name] !== undefined ? String(params[name]) : ''
  })

// Plurals use "<key>_one" and "<key>_other" when a count is given.
export const tr = (key: string, params: Record<string, any> = {}): string => {
  let v: any
  if (typeof params.count === 'number') {
    const form = new Intl.PluralRules(current).select(params.count)
    v = lookup(`${key}_${form}`) ?? lookup(`${key}_other`)
  }
  if (v === undefined) v = lookup(key)
  return typeof v === 'string' ? fill(v, params) : v === undefined ? key : String(v)
}
// Lists (arrays of objects) and nested objects from a locale file.
export const trList = (key: string): any[] => {
  const v = lookup(key)
  return Array.isArray(v) ? v : []
}

const Ctx = createContext(0)
export function I18nProvider({ children }: { children: ReactNode }) {
  const lang = useSyncExternalStore(subscribe, getLanguage)
  useEffect(() => applyDocument(), [lang])
  return <Ctx.Provider value={0}>{children}</Ctx.Provider>
}

export function useT() {
  const lang = useSyncExternalStore(subscribe, getLanguage)
  useContext(Ctx)
  const t = useCallback((key: string, params?: Record<string, any>) => tr(key, params), [lang])
  const tl = useCallback((key: string) => trList(key), [lang])
  return useMemo(() => ({ t, tl, lang, languages, setLanguage }), [t, tl, lang])
}
