import { ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { Product, img, money, num } from './api'
import { useApp } from './store'

const P = (d: string, w = 1.7) => (p: { size?: number; fill?: boolean }) => (
  <svg width={p.size || 22} height={p.size || 22} viewBox="0 0 24 24" fill={p.fill ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>)
export const I = {
  home: P('M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10'), grid: P('M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z'),
  heart: P('M12 20.5s-8-4.8-8-11A4.5 4.5 0 0112 7a4.5 4.5 0 018 2.5c0 6.2-8 11-8 11z'), bag: P('M5 8h14l-1 12H6L5 8zM9 8V6a3 3 0 016 0v2'),
  user: P('M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 3.6-6 8-6s8 2 8 6'), search: P('M11 18a7 7 0 100-14 7 7 0 000 14zM21 21l-5-5'),
  back: P('M15 5l-7 7 7 7'), filter: P('M4 6h16M7 12h10M10 18h4'), plus: P('M12 5v14M5 12h14'), check: P('M5 12.5l4.5 4.5L19 7.5'), x: P('M6 6l12 12M18 6L6 18'),
  box: P('M3 7l9-4 9 4v10l-9 4-9-4V7zM3 7l9 4 9-4M12 11v10'),
}

export const Skel = ({ h = 200, w = '100%' }: { h?: number; w?: string }) => <div className="skel" style={{ height: h, width: w }} />
export const GridSkel = () => <div className="grid">{[0, 1, 2, 3].map(i => <div key={i}><Skel h={210} /><div style={{ height: 8 }} /><Skel h={14} w="80%" /></div>)}</div>

export function Empty({ icon, title, text, action }: { icon: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return <div className="empty"><div className="ic">{icon}</div><h3>{title}</h3>{text && <p className="muted">{text}</p>}{action}</div>
}
export function ErrorState({ onRetry }: { onRetry: () => void }) {
  const { t } = useApp()
  return <Empty icon={<I.x />} title={navigator.onLine ? t('error_load') : t('offline')} action={<button className="btn sm" onClick={onRetry}>{t('retry')}</button>} />
}

export function ProductCard({ p }: { p: Product }) {
  const { wishlist, toggleWish, t } = useApp()
  const on = wishlist.has(p.id)
  return (
    <Link to={`/product/${p.id}`} className="card">
      <div className="ph">
        <img src={img(p.image)} alt={p.name} loading="lazy" />
        {p.discount_percent > 0 ? <span className="tag sale">-{p.discount_percent}%</span> : p.is_new ? <span className="tag">New</span> : null}
        <button className="wish" aria-label="wishlist" onClick={e => { e.preventDefault(); toggleWish(p.id) }} style={{ color: on ? 'var(--danger)' : 'var(--charcoal)' }}><I.heart size={18} fill={on} /></button>
        {!p.in_stock && <div className="soldout">{t('out_of_stock')}</div>}
      </div>
      <div className="name">{p.name}</div>
      {p.brand_name && <div className="brand">{p.brand_name}</div>}
      <div style={{ marginTop: 3 }}><span className="price">{money(p.base_price)}</span>{p.old_price && num(p.old_price) > num(p.base_price) && <span className="old">{money(p.old_price)}</span>}</div>
      <div className="dots">{p.colors.slice(0, 5).map(c => <i key={c.name} className="dot" style={{ background: c.hex || '#ccc' }} />)}</div>
    </Link>)
}

export function Sheet({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  return <><div className="sheet-bg" onClick={onClose} /><div className="sheet" role="dialog">{children}</div></>
}

export function Nav() {
  const { t, cart } = useApp()
  const items: [string, string, keyof typeof I][] = [['/', 'home', 'home'], ['/catalog', 'catalog', 'grid'], ['/wishlist', 'wishlist', 'heart'], ['/cart', 'cart', 'bag'], ['/profile', 'profile', 'user']]
  return <nav className="nav"><div>{items.map(([to, k, ic]) => { const Ic = I[ic]; return (
    <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => (isActive ? 'on' : '')}>
      <span style={{ position: 'relative' }}><Ic size={22} />{k === 'cart' && !!cart?.count && <span className="badge">{cart.count}</span>}</span>{t(k)}</NavLink>) })}</div></nav>
}
