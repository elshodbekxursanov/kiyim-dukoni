import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Address, ApiError, Order, Product, api, img, money, num, tg } from './api'
import { useApp } from './store'
import { Empty, ErrorState, GridSkel, I, ProductCard, Skel } from './ui'

export function Wishlist() {
  const { t, wishlist } = useApp()
  const [items, setItems] = useState<Product[] | null>(null), [err, setErr] = useState(false)
  const load = () => api<{ results: Product[] }>('/wishlist/').then(r => setItems(r.results)).catch(() => setErr(true))
  useEffect(() => { load() }, [wishlist.size]) // eslint-disable-line
  return <div className="page"><h1>{t('wishlist')}</h1>
    {err ? <ErrorState onRetry={load} /> : !items ? <GridSkel /> : !items.length ? <Empty icon={<I.heart size={30} />} title={t('wl_empty')} action={<Link to="/catalog" className="btn sm" style={{ display: 'inline-flex', marginTop: 12 }}>{t('catalog')}</Link>} /> :
      <div className="grid">{items.map(p => <ProductCard key={p.id} p={p} />)}</div>}</div>
}

export function CartPage() {
  const { t, cart, setCart, refreshCart, toast } = useApp(), nav = useNavigate()
  const [promo, setPromo] = useState(''), [busy, setBusy] = useState(false)
  useEffect(() => { refreshCart().catch(() => {}) }, []) // eslint-disable-line
  if (!cart) return <div className="page narrow"><Skel h={110} /></div>
  const run = async (fn: () => Promise<any>) => { setBusy(true); try { setCart(await fn()) } catch (e) { toast(e instanceof ApiError ? e.message : 'Xatolik', 'err') } finally { setBusy(false) } }
  if (!cart.items.length) return <div className="page narrow"><h1>{t('cart')}</h1><Empty icon={<I.bag size={30} />} title={t('cart_empty')} text={t('cart_empty_d')} action={<Link to="/catalog" className="btn sm" style={{ display: 'inline-flex', marginTop: 12 }}>{t('catalog')}</Link>} /></div>
  const bad = cart.items.some(i => !i.ok)
  return <div className="page narrow"><h1>{t('cart')}</h1>
    {cart.items.map(i => <div className="line" key={i.id}>
      <Link to={`/product/${i.product_id}`} className="thumb"><img src={img(i.image)} alt="" /></Link>
      <div className="grow"><div className="row between"><b style={{ fontSize: 14 }}>{i.name}</b><button disabled={busy} aria-label="remove" onClick={() => run(() => api(`/cart/items/${i.id}/`, { method: 'DELETE' }))}><I.x size={18} /></button></div>
        <div className="muted small">{i.color} · {i.size}</div>
        {!i.ok && <div className="errtxt">{i.available > 0 ? `${i.available} ${t('left')}` : t('out_of_stock')}</div>}
        <div className="row between" style={{ marginTop: 10 }}>
          <div className="qty"><button disabled={busy || i.quantity <= 1} onClick={() => run(() => api(`/cart/items/${i.id}/`, { method: 'PATCH', body: { quantity: i.quantity - 1 } }))}>−</button><span>{i.quantity}</span>
            <button disabled={busy} onClick={() => run(() => api(`/cart/items/${i.id}/`, { method: 'PATCH', body: { quantity: i.quantity + 1 } }))}>+</button></div>
          <b>{money(i.line_total)}</b></div></div></div>)}
    <div className="row" style={{ marginTop: 16 }}>
      <input className="input" placeholder={t('promo')} value={promo} onChange={e => setPromo(e.target.value)} />
      <button className="btn sm" disabled={busy || !promo} onClick={() => run(() => api('/cart/promo/', { method: 'POST', body: { code: promo } }).then(r => { setPromo(''); return r }))}>{t('promo_apply')}</button></div>
    {cart.promo_code && <div className="row between small" style={{ marginTop: 8 }}><span className="pill ok">{cart.promo_code}</span><button className="link" onClick={() => run(() => api('/cart/promo/', { method: 'POST', body: { code: '' } }))}>{t('delete')}</button></div>}
    {cart.promo_error && <div className="errtxt">{cart.promo_error}</div>}
    <div className="sum">
      <div className="r"><span>{t('subtotal')}</span><span>{money(cart.subtotal)}</span></div>
      {num(cart.discount_total) > 0 && <div className="r"><span>{t('discount')}</span><span style={{ color: 'var(--ok)' }}>−{money(cart.discount_total)}</span></div>}
      <div className="r t"><span>{t('total')}</span><span>{money(cart.total)}</span></div>
    </div>
    <div className="muted small" style={{ marginTop: 8 }}>{t('delivery')}: {t('checkout')}</div>
    <div style={{ height: 16 }} />
    <button className="btn" disabled={busy || bad} onClick={() => nav('/checkout')}>{t('checkout')}</button></div>
}

interface Opts { branches: { id: number; name: string; address: string }[]; tariffs: { name: string; fee: string }[] }
const emptyAddr = { title: '', region: '', city: '', street: '', house: '', apartment: '', comment: '' }

export function Checkout() {
  const { t, user, cart, setCart, refreshCart, toast } = useApp(), nav = useNavigate()
  const [name, setName] = useState(user ? `${user.first_name} ${user.last_name}`.trim() : ''), [phone, setPhone] = useState(user?.phone || '')
  const [dtype, setDtype] = useState<'COURIER' | 'PICKUP'>('COURIER'), [pay, setPay] = useState<'cash' | 'click' | 'payme'>('cash')
  const [addrs, setAddrs] = useState<Address[]>([]), [addrId, setAddrId] = useState<number | null>(null), [newAddr, setNewAddr] = useState(false), [na, setNa] = useState(emptyAddr)
  const [opts, setOpts] = useState<Opts | null>(null), [branch, setBranch] = useState<number | null>(null), [comment, setComment] = useState('')
  const [errs, setErrs] = useState<Record<string, string>>({}), [busy, setBusy] = useState(false), [done, setDone] = useState<Order | null>(null)
  const [idem] = useState(() => crypto.randomUUID?.() || String(Date.now()) + Math.random())
  const region = addrs.find(a => a.id === addrId)?.city || ''

  useEffect(() => { api<Address[]>('/me/addresses/').then(a => { setAddrs(a); if (a[0]) setAddrId(a[0].id); else setNewAddr(true) }); api<Opts>('/delivery/options/').then(o => { setOpts(o); if (o.branches[0]) setBranch((o.branches[0] as any).id) }) }, [])
  useEffect(() => { api(`/cart/?delivery_type=${dtype}&region=${encodeURIComponent(region)}`).then(setCart as any).catch(() => {}) }, [dtype, region]) // eslint-disable-line

  const validate = () => {
    const e: Record<string, string> = {}
    if (!name.trim()) e.name = t('required'); if (phone.replace(/\D/g, '').length < 9) e.phone = t('required')
    if (dtype === 'COURIER' && newAddr && (!na.city.trim() || !na.street.trim())) e.addr = t('required')
    if (dtype === 'COURIER' && !newAddr && !addrId) e.addr = t('required')
    setErrs(e); return !Object.keys(e).length
  }
  const submit = async () => {
    if (!validate() || busy) return
    setBusy(true)
    try {
      let aid = addrId
      if (dtype === 'COURIER' && newAddr) { const a = await api<Address>('/me/addresses/', { method: 'POST', body: na }); aid = a.id }
      await api('/me/', { method: 'PATCH', body: { phone, first_name: name.split(' ')[0], last_name: name.split(' ').slice(1).join(' ') } })
      const o = await api<Order>('/orders/', { method: 'POST', headers: { 'Idempotency-Key': idem }, body: { delivery_type: dtype, payment_method: pay, contact_name: name, contact_phone: phone, address_id: dtype === 'COURIER' ? aid : null, branch_id: dtype === 'PICKUP' ? branch : null, comment } })
      setDone(o); refreshCart(); tg?.HapticFeedback?.notificationOccurred?.('success')
    } catch (e) { toast(e instanceof ApiError ? e.message : 'Xatolik', 'err'); refreshCart() } finally { setBusy(false) }
  }
  const payNow = async () => {
    if (!done) return
    try {
      const r = await api<{ pay_url: string; mock: boolean }>('/payments/initiate/', { method: 'POST', body: { order: done.id } })
      if (r.mock) { setDone(await api<Order>('/payments/mock-confirm/', { method: 'POST', body: { order: done.id } })); toast(t('P_PAID')) }
      else if (tg?.openLink) tg.openLink(r.pay_url); else window.open(r.pay_url, '_blank')
    } catch (e) { toast(e instanceof ApiError ? e.message : 'Xatolik', 'err') }
  }

  if (done) return <div className="page success"><div className="ok"><I.check size={38} /></div><h1>{t('order_placed')}</h1>
    <p className="muted">#{done.order_number} · {money(done.total)}</p>
    {done.payment_method !== 'cash' && done.payment_status !== 'PAID' && <button className="btn gold" onClick={payNow} style={{ marginBottom: 10 }}>{t('pay_now')}</button>}
    <button className="btn" onClick={() => nav(`/orders/${done.id}`, { replace: true })}>{t('my_orders')}</button>
    <button className="btn ghost" style={{ marginTop: 10 }} onClick={() => nav('/', { replace: true })}>{t('back_to_shop')}</button></div>
  if (!cart) return <div className="page narrow"><Skel /></div>
  if (!cart.items.length) return <div className="page narrow"><Empty icon={<I.bag size={30} />} title={t('cart_empty')} /></div>

  const Field = ({ k, label, children }: { k: string; label: string; children: React.ReactNode }) => <label className="field"><span>{label}</span>{children}{errs[k] && <div className="errtxt">{errs[k]}</div>}</label>
  return <div className="page narrow"><button className="back" onClick={() => nav(-1)}><I.back size={18} /> {t('cart')}</button><h1>{t('checkout')}</h1>
    <h2 style={{ fontSize: 19, marginBottom: 10 }}>{t('contact')}</h2>
    <Field k="name" label={t('name')}><input className={'input' + (errs.name ? ' err' : '')} value={name} onChange={e => setName(e.target.value)} /></Field>
    <Field k="phone" label={t('phone')}><input className={'input' + (errs.phone ? ' err' : '')} inputMode="tel" placeholder="+998 90 123 45 67" value={phone} onChange={e => setPhone(e.target.value)} /></Field>
    <h2 style={{ fontSize: 19, margin: '18px 0 10px' }}>{t('delivery_type')}</h2>
    {(['COURIER', 'PICKUP'] as const).map(k => <button key={k} className={'opt' + (dtype === k ? ' on' : '')} onClick={() => setDtype(k)}><span className="radio" /><span className="grow"><b>{t(k === 'COURIER' ? 'courier' : 'pickup')}</b></span><span className="muted small">{k === 'PICKUP' ? t('free') : ''}</span></button>)}
    {dtype === 'COURIER' ? <>
      {addrs.map(a => <button key={a.id} className={'opt' + (!newAddr && addrId === a.id ? ' on' : '')} onClick={() => { setAddrId(a.id); setNewAddr(false) }}><span className="radio" /><span className="grow"><b>{a.title || a.city}</b><div className="muted small">{a.city}, {a.street} {a.house}{a.apartment && `, ${a.apartment}`}</div></span></button>)}
      <button className={'opt' + (newAddr ? ' on' : '')} onClick={() => setNewAddr(true)}><span className="radio" /><b>{t('new_address')}</b></button>
      {newAddr && <div className="card-box">
        {(['city', 'street', 'house', 'apartment'] as const).map(k => <label className="field" key={k}><span>{t(k === 'apartment' ? 'apt' : k)}</span><input className="input" value={na[k]} onChange={e => setNa({ ...na, [k]: e.target.value })} /></label>)}
      </div>}
      {errs.addr && <div className="errtxt">{errs.addr}</div>}
    </> : (opts?.branches || []).map(b => <button key={b.id} className={'opt' + (branch === b.id ? ' on' : '')} onClick={() => setBranch(b.id)}><span className="radio" /><span className="grow"><b>{b.name}</b><div className="muted small">{b.address}</div></span></button>)}
    <h2 style={{ fontSize: 19, margin: '18px 0 10px' }}>{t('payment')}</h2>
    {(['cash', 'click', 'payme'] as const).map(k => <button key={k} className={'opt' + (pay === k ? ' on' : '')} onClick={() => setPay(k)}><span className="radio" /><b>{k === 'cash' ? t('cash') : k === 'click' ? 'Click' : 'Payme'}</b></button>)}
    <Field k="c" label={t('comment')}><textarea className="input" value={comment} onChange={e => setComment(e.target.value)} maxLength={500} /></Field>
    <div className="sum">
      <div className="r"><span>{t('subtotal')}</span><span>{money(cart.subtotal)}</span></div>
      {num(cart.discount_total) > 0 && <div className="r"><span>{t('discount')}</span><span>−{money(cart.discount_total)}</span></div>}
      <div className="r"><span>{t('delivery')}</span><span>{num(cart.delivery_fee) ? money(cart.delivery_fee) : t('free')}</span></div>
      <div className="r t"><span>{t('total')}</span><span>{money(cart.total)}</span></div></div>
    <div style={{ height: 16 }} /><button className="btn" disabled={busy} onClick={submit}>{busy ? '...' : `${t('confirm_order')} · ${money(cart.total)}`}</button></div>
}
