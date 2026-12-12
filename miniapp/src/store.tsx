import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from 'react'
import { api, login, Cart, User, tg } from './api'
import { Lang, t as tr } from './i18n'

interface Ctx {
  ready: boolean; error: string; user: User | null; lang: Lang; t: (k: string) => string
  cart: Cart | null; refreshCart: () => Promise<void>; setCart: (c: Cart) => void
  wishlist: Set<number>; toggleWish: (id: number) => Promise<void>
  setLang: (l: Lang) => Promise<void>; setUser: (u: User) => void
  toast: (m: string, kind?: 'ok' | 'err') => void; toastMsg: { m: string; kind: string } | null; retry: () => void
}
const C = createContext<Ctx>(null as any)
export const useApp = () => useContext(C)

export function Provider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false), [error, setError] = useState('')
  const [user, setUser] = useState<User | null>(null)
  const [cart, setCart] = useState<Cart | null>(null)
  const [wishlist, setWish] = useState<Set<number>>(new Set())
  const [toastMsg, setToast] = useState<{ m: string; kind: string } | null>(null)
  const lang: Lang = user?.language || 'uz'

  const toast = useCallback((m: string, kind: 'ok' | 'err' = 'ok') => { setToast({ m, kind }); setTimeout(() => setToast(null), 2200) }, [])
  const refreshCart = useCallback(async () => { setCart(await api<Cart>('/cart/')) }, [])

  const boot = useCallback(async () => {
    setError('')
    try {
      tg?.ready?.(); tg?.expand?.()
      const u = await login(); setUser(u)
      await refreshCart()
      const guest: number[] = JSON.parse(localStorage.getItem('vl_guest_wish') || '[]')
      if (guest.length) { await api('/wishlist/', { method: 'PUT', body: { product_ids: guest } }); localStorage.removeItem('vl_guest_wish') }
      const w = await api<{ ids: number[] }>('/wishlist/'); setWish(new Set(w.ids))
      setReady(true)
    } catch (e: any) { setError(e.message || 'error') }
  }, [refreshCart])
  useEffect(() => { boot() }, [boot])

  const toggleWish = async (id: number) => {
    const has = wishlist.has(id), n = new Set(wishlist)
    has ? n.delete(id) : n.add(id); setWish(n)
    try { has ? await api(`/wishlist/${id}/`, { method: 'DELETE' }) : await api('/wishlist/', { method: 'POST', body: { product: id } }) }
    catch { setWish(wishlist); toast('Xatolik', 'err') }
  }
  const setLang = async (l: Lang) => { const u = await api<User>('/me/', { method: 'PATCH', body: { language: l } }); setUser(u) }

  return <C.Provider value={{ ready, error, user, lang, t: k => tr(lang, k), cart, refreshCart, setCart, wishlist, toggleWish, setLang, setUser, toast, toastMsg, retry: boot }}>{children}</C.Provider>
}
