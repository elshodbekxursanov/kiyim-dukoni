export const API = (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:8000'
const BASE = API + '/api/v1'

let token = localStorage.getItem('vl_token') || ''
export const setToken = (t: string) => { token = t; localStorage.setItem('vl_token', t) }

export class ApiError extends Error {
  constructor(public code: string, message: string, public status: number, public fields: Record<string, unknown> = {}) { super(message) }
}

export const img = (u?: string) => (!u ? '' : u.startsWith('/') ? API + u : u)
export const num = (v: unknown) => Number(v) || 0
export const money = (v: unknown) => num(v).toLocaleString('ru-RU').replace(/,/g, ' ') + " so'm"

export async function api<T = any>(path: string, opts: { method?: string; body?: unknown; headers?: Record<string, string> } = {}): Promise<T> {
  const r = await fetch(BASE + path, {
    method: opts.method || 'GET',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...opts.headers },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  })
  if (r.status === 204) return undefined as T
  const data = await r.json().catch(() => ({}))
  if (!r.ok) throw new ApiError(data.code || 'error', data.message || 'Xatolik', r.status, data.errors)
  return data
}

export interface Product {
  id: number; name: string; sku: string; base_price: string; old_price: string | null; discount_percent: number
  gender_group: string; brand_name: string; image: string; colors: { name: string; hex: string }[]; in_stock: boolean
  is_new: boolean; is_bestseller: boolean; is_featured: boolean
  description?: string; material?: string; care?: string; size_chart?: string; season?: string
  images?: { id: number; url: string }[]; variants?: Variant[]
}
export interface Variant { id: number; sku: string; color: string; color_hex: string; size: string; price: string; available: number }
export interface CartItem { id: number; variant_id: number; product_id: number; name: string; color: string; size: string; image: string; unit_price: string; quantity: number; line_total: string; available: number; ok: boolean }
export interface Cart { items: CartItem[]; promo_code: string; promo_error: string | null; subtotal: string; discount_total: string; delivery_fee: string; total: string; count: number }
export interface Category { id: number; name_uz: string; name_ru: string; slug: string; children: Category[] }
export interface Order {
  id: number; order_number: string; status: string; payment_status: string; payment_method: string; delivery_type: string
  subtotal: string; discount_total: string; delivery_fee: string; total: string; created_at: string
  items: { id: number; product_snapshot: string; color_snapshot: string; size_snapshot: string; image_snapshot: string; unit_price: string; quantity: number }[]
  history: { new_status: string; created_at: string; note: string }[]; branch_name: string; branch_address: string; address_snapshot: Record<string, string>
}
export interface Address { id: number; title: string; region: string; city: string; street: string; house: string; apartment: string; comment: string }
export interface User { first_name: string; last_name: string; phone: string; language: 'uz' | 'ru'; marketing_opt_in: boolean }

export const tg = (window as any).Telegram?.WebApp

export async function login(): Promise<User> {
  let init: string = tg?.initData || ''
  if (!init) { // browser dev mode (backend allows only when ALLOW_DEV_AUTH)
    let id = localStorage.getItem('vl_dev_id'); if (!id) { id = String(100000 + Math.floor(Math.random() * 899999)); localStorage.setItem('vl_dev_id', id) }
    init = 'dev:' + id
  }
  const r = await api<{ token: string; user: User }>('/auth/telegram/', { method: 'POST', body: { init_data: init } })
  setToken(r.token)
  return r.user
}
