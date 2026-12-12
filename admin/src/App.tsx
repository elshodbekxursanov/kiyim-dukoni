import { LANGS, getLang, setLang, t } from './i18n'
import { FormEvent, useEffect, useState } from 'react'
import { NavLink, Navigate, Route, Routes } from 'react-router-dom'
import { ApiError, Me, api, can, hasToken, setToken } from './api'
import Dashboard from './Dashboard'
import Inventory from './Inventory'
import Orders from './Orders'
import { Customers, Marketing, Settings } from './Other'
import Products, { ProductEditor } from './Products'
import { ToastProvider } from './ui'

function Login({ onDone }: { onDone: (m: Me) => void }) {
  const [u, setU] = useState(''), [p, setP] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('')
    try { const r = await api('/admin/auth/login/', { method: 'POST', body: { username: u, password: p } }); setToken(r.token); onDone(r.user) }
    catch (e) { setErr(e instanceof ApiError ? (e.status === 429 ? t('Juda ko\'p urinish') : t('Login yoki parol noto\'g\'ri')) : t('Server bilan aloqa yo\'q')) } finally { setBusy(false) }
  }
  return <div className="login"><form className="card" onSubmit={submit}><div style={{ font: "700 26px 'Cormorant Garamond',serif", letterSpacing: 6, textAlign: 'center', marginBottom: 4 }}>VELORA</div><div className="langsw" style={{ color: '#111' }}>{LANGS.map(l => <button key={l} type="button" className={getLang() === l ? 'on' : ''} style={{ borderColor: '#bbb' }} onClick={() => setLang(l)}>{l.toUpperCase()}</button>)}</div><div className="mut sm" style={{ textAlign: 'center', marginBottom: 20 }}>{t('Admin panel')}</div>
    <label className="field"><span>{t('Login')}</span><input className="input" autoFocus value={u} onChange={e => setU(e.target.value)} autoComplete="username" /></label>
    <label className="field"><span>{t('Parol')}</span><input className="input" type="password" value={p} onChange={e => setP(e.target.value)} autoComplete="current-password" /></label>
    {err && <div className="err" style={{ marginBottom: 10 }}>{err}</div>}<button className="btn" style={{ width: '100%' }} disabled={busy || !u || !p}>{busy ? '…' : t('Kirish')}</button></form></div>
}

export default function App() {
  const [me, setMe] = useState<Me | null>(null), [ready, setReady] = useState(!hasToken())
  useEffect(() => { if (hasToken()) api('/admin/me/').then(setMe).catch(() => setToken('')).finally(() => setReady(true)) }, [])
  if (!ready) return null
  if (!me) return <ToastProvider><Login onDone={setMe} /></ToastProvider>
  const items: [string, string, string][] = [['/', t('Dashboard'), 'analytics'], ['/orders', t('Buyurtmalar'), 'orders'], ['/products', t('Mahsulotlar'), 'catalog'], ['/inventory', t('Ombor'), 'inventory'], ['/customers', t('Mijozlar'), 'customers'], ['/marketing', t('Marketing'), 'marketing'], ['/settings', t('Sozlamalar'), 'delivery']]
  const visible = items.filter(([, , m]) => can(me, m)); const home = visible[0]?.[0] || '/'
  const guard = (m: string, el: JSX.Element) => can(me, m) ? el : <Navigate to={home} />
  return <ToastProvider><div className="layout">
    <aside className="side"><div className="logo">VELORA<small>ADMIN</small></div><div className="langsw">{LANGS.map(l => <button key={l} className={getLang() === l ? 'on' : ''} onClick={() => setLang(l)}>{l.toUpperCase()}</button>)}</div>{visible.map(([to, l]) => <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => (isActive ? 'on' : '')}><span className="t">{l}</span><span style={{ display: 'none' }}>{l[0]}</span></NavLink>)}
      <div className="me"><b>{me.name}</b><br />{me.role}<br /><button className="btn ghost sm" style={{ marginTop: 8 }} onClick={() => { api('/admin/me/').catch(() => {}); setToken(''); setMe(null) }}>{t('Chiqish')}</button></div></aside>
    <main className="main"><Routes>
      <Route path="/" element={can(me, 'analytics') ? <Dashboard /> : <Navigate to={home} />} />
      <Route path="/orders" element={guard('orders', <Orders me={me} />)} /><Route path="/products" element={guard('catalog', <Products me={me} />)} /><Route path="/products/:id" element={guard('catalog', <ProductEditor me={me} />)} />
      <Route path="/inventory" element={guard('inventory', <Inventory me={me} />)} /><Route path="/customers" element={guard('customers', <Customers />)} />
      <Route path="/marketing" element={guard('marketing', <Marketing me={me} />)} /><Route path="/settings" element={guard('delivery', <Settings me={me} />)} />
      <Route path="*" element={<Navigate to={home} />} /></Routes></main></div></ToastProvider>
}
