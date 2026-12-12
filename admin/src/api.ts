import { LOCALE, errText, t } from './i18n'
export const API = (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:8000'
let token = sessionStorage.getItem('vla_token') || ''
export const setToken = (t: string) => { token = t; t ? sessionStorage.setItem('vla_token', t) : sessionStorage.removeItem('vla_token') }
export const hasToken = () => !!token
export class ApiError extends Error { constructor(public code: string, m: string, public status: number, public fields: Record<string, any> = {}) { super(m) } }
export const money = (v: unknown) => (Number(v) || 0).toLocaleString(LOCALE) + ' ' + t("so'm")
export const img = (u?: string) => (!u ? '' : u.startsWith('/') ? API + u : u)
export const dt = (d: string) => new Date(d).toLocaleString(LOCALE, { timeZone: 'Asia/Tashkent', day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' })

export async function api<T = any>(path: string, o: { method?: string; body?: unknown; form?: FormData } = {}): Promise<T> {
  const r = await fetch(API + '/api/v1' + path, {
    method: o.method || 'GET',
    headers: { ...(o.form ? {} : { 'Content-Type': 'application/json' }), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: o.form ?? (o.body === undefined ? undefined : JSON.stringify(o.body)),
  })
  if (r.status === 204) return undefined as T
  const d = await r.json().catch(() => ({}))
  if (!r.ok) { if (r.status === 401 && token) { setToken(''); location.reload() } throw new ApiError(d.code || 'error', errText(d.code, d.message || t('Xatolik')), r.status, d.errors) }
  return d
}
export async function download(path: string, name: string) {
  const r = await fetch(API + '/api/v1' + path, { headers: { Authorization: `Bearer ${token}` } })
  const b = await r.blob(), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; a.click(); URL.revokeObjectURL(a.href)
}
export interface Me { id: number; name: string; username: string; role: string; permissions: Record<string, string> }
export const can = (me: Me | null, module: string, write = false) => {
  if (!me) return false; const p = me.permissions[module] || me.permissions['*']; return !!p && (!write || p.includes('w'))
}
export interface Page<T> { count: number; results: T[] }
