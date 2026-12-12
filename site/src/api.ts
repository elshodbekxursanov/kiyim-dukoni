import { errText, getLang, t } from './i18n'
import { Product } from './types/index';

const GUEST_KEY = 'velora_web_token';   // anonymous guest only (no personal data behind it)
const HINT_KEY = 'velora_has_session';  // boolean hint only; the real credentials never touch JS storage

export class ApiError extends Error {
  constructor(public status: number, message: string, public data?: any) { super(message); }
}

export interface AuthUser { id: number; first_name: string; last_name: string; email: string; phone: string }

/** Access JWT lives only in memory (lost on reload, restored through the httpOnly refresh cookie). */
let accessToken: string | null = null;
let refreshing: Promise<boolean> | null = null;
const listeners = new Set<(u: AuthUser | null) => void>();
export const onAuthChange = (fn: (u: AuthUser | null) => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
const emit = (u: AuthUser | null) => listeners.forEach(fn => fn(u));

function setSession(d: { access: string; user: AuthUser }) {
  accessToken = d.access;
  localStorage.setItem(HINT_KEY, '1');
  localStorage.removeItem(GUEST_KEY); // a signed-in user must never keep a guest identity around
  emit(d.user);
}
function clearSession() {
  accessToken = null;
  localStorage.removeItem(HINT_KEY);
  emit(null);
}

const post = (path: string, body?: unknown) => fetch('/api/v1' + path, {
  method: 'POST', credentials: 'same-origin',
  headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'velora' },
  body: body === undefined ? undefined : JSON.stringify(body),
});

/** Rotates the refresh cookie and gets a fresh access token. Concurrent callers share one request. */
export function refreshSession(): Promise<boolean> {
  if (!refreshing) {
    refreshing = post('/auth/refresh/').then(async r => {
      if (!r.ok) { clearSession(); return false; }
      setSession(await r.json()); return true;
    }).catch(() => false).finally(() => { refreshing = null; });
  }
  return refreshing;
}

async function authCall(path: string, body: unknown): Promise<AuthUser> {
  const r = await post(path, body);
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiError(r.status, errText(data?.code, data?.message || data?.error?.message || t('Xatolik yuz berdi')), data);
  setSession(data);
  return data.user;
}
export const register = (b: { email: string; password: string; first_name: string; phone?: string }) => authCall('/auth/register/', b);
export const login = (b: { email: string; password: string }) => authCall('/auth/login/', b);
export async function logout() { await post('/auth/logout/').catch(() => {}); clearSession(); }

/** On page load: if the browser had a session, try to resume it. Returns the user or null. */
export async function restoreSession(): Promise<AuthUser | null> {
  if (!localStorage.getItem(HINT_KEY)) return null;
  let user: AuthUser | null = null;
  const off = onAuthChange(u => { user = u; });
  await refreshSession();
  off();
  return user;
}

async function newGuestToken(): Promise<string> {
  const r = await fetch('/api/v1/auth/web/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
  if (!r.ok) throw new ApiError(r.status, t('Sessiya yaratib bo\'lmadi'));
  const d = await r.json();
  localStorage.setItem(GUEST_KEY, d.token);
  return d.token;
}

async function currentToken(): Promise<string> {
  if (accessToken) return accessToken;
  if (localStorage.getItem(HINT_KEY) && await refreshSession() && accessToken) return accessToken;
  return localStorage.getItem(GUEST_KEY) || newGuestToken();
}

/** Calls the Django API. `auth:true` sends the signed-in user's JWT, or an anonymous guest token. */
export async function api<T = any>(path: string, opts: { method?: string; body?: unknown; headers?: Record<string, string>; auth?: boolean } = {}): Promise<T> {
  const call = async (token?: string) => fetch('/api/v1' + path, {
    method: opts.method || 'GET', credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}), ...opts.headers },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  });
  let r = await call(opts.auth ? await currentToken() : undefined);
  if (r.status === 401 && opts.auth) {
    accessToken = null;
    r = await call(await currentToken()); // refresh (or new guest) once, then give up
  }
  if (r.status === 204) return undefined as T;
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiError(r.status, errText(data?.code, data?.error?.message || data?.message || data?.detail || t('Xatolik yuz berdi')), data);
  return data as T;
}

const GENDER: Record<string, string> = { men: 'erkaklar', women: 'ayollar', unisex: 'unisex', kids: 'bolalar' };

/** API product (?full=1) -> the shape the site components expect. */
export function mapProduct(p: any): Product {
  const variants = (p.variants || []) as any[];
  const colors: Product['colors'] = [];
  variants.forEach(v => { if (!colors.some(c => c.name === v.color)) colors.push({ name: v.color, hex: v.color_hex || '#cccccc' }); });
  const sizeNames = [...new Set(variants.map(v => v.size))] as string[];
  const sizes = sizeNames.map(name => ({ name, available: variants.some(v => v.size === name && v.available > 0) }));
  const images = (p.images || []).map((i: any) => i.url);
  const price = Number(p.base_price), old = p.old_price ? Number(p.old_price) : undefined;
  const stock = variants.reduce((s, v) => s + (v.available || 0), 0);
  return {
    id: p.id, title: p.name, slug: p.slug, price, originalPrice: old && old > price ? old : undefined,
    category: GENDER[p.gender_group] || p.gender_group || 'unisex', subcategory: p.category_name || p.category_slug || '',
    image: images[0] || p.image || '', images: images.length ? images : [p.image].filter(Boolean),
    colors, sizes, description: p.description || '', shortDescription: (p.description || '').slice(0, 120),
    features: [p.material && `${t('Tarkib')}: ${p.material}`, p.brand_name && `${t('Brend')}: ${p.brand_name}`, p.season && `${t('Mavsum')}: ${p.season}`, p.size_chart && `${t("O'lchamlar")}: ${String(p.size_chart).replace(/\n/g, ' · ')}`].filter(Boolean) as string[], rating: Number(p.rating) || 0, reviews: p.reviews_count || 0, inStock: stock > 0, stockCount: stock,
    isNew: p.is_new, isBestSeller: p.is_bestseller, isSale: p.discount_percent > 0, isFeatured: p.is_featured,
    discount: p.discount_percent || undefined, tags: (p.tags || []) as string[], brand: p.brand_name || 'VELORA',
    material: p.material || '', careInstructions: String(p.care || '').split('\n').filter(Boolean), sku: p.sku,
    createdAt: new Date().toISOString(), variants,
  } as Product;
}

export async function fetchProducts(): Promise<Product[]> {
  const d = await api<{ results: any[] }>(`/products/?full=1&limit=100&lang=${getLang()}`);
  return d.results.map(mapProduct);
}
