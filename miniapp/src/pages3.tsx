import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Address, ApiError, Order, api, img, money } from './api'
import { useApp } from './store'
import { Empty, ErrorState, I, Skel } from './ui'

const pcls = (s: string) => (s === 'PAID' ? 'ok' : ['FAILED', 'CANCELLED'].includes(s) ? 'bad' : 'warn')
const scls = (s: string) => (['DELIVERED', 'COMPLETED'].includes(s) ? 'ok' : ['CANCELLED', 'RETURNED'].includes(s) ? 'bad' : '')
const fmt = (d: string) => new Date(d).toLocaleString('ru-RU', { timeZone: 'Asia/Tashkent', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

export function Orders() {
  const { t } = useApp()
  const [items, setItems] = useState<Order[] | null>(null), [err, setErr] = useState(false)
  const load = () => api<{ results: Order[] }>('/orders/my/').then(r => setItems(r.results)).catch(() => setErr(true))
  useEffect(() => { load() }, [])
  return <div className="page narrow"><Link to="/profile" className="back"><I.back size={18} /> {t('profile')}</Link><h1>{t('my_orders')}</h1>
    {err ? <ErrorState onRetry={load} /> : !items ? <Skel h={90} /> : !items.length ? <Empty icon={<I.box size={30} />} title={t('no_orders')} /> :
      items.map(o => <Link to={`/orders/${o.id}`} key={o.id} className="card-box" style={{ display: 'block' }}>
        <div className="row between"><b>#{o.order_number}</b><span className={'pill ' + scls(o.status)}>{t('S_' + o.status)}</span></div>
        <div className="muted small" style={{ margin: '4px 0 8px' }}>{fmt(o.created_at)} · {o.items.reduce((a, i) => a + i.quantity, 0)} {t('items')}</div>
        <div className="row">{o.items.slice(0, 4).map(i => <img key={i.id} src={img(i.image_snapshot)} alt="" style={{ width: 42, height: 52, objectFit: 'cover', borderRadius: 8 }} />)}<span className="grow" /><b>{money(o.total)}</b></div></Link>)}</div>
}

export function OrderDetail() {
  const { id } = useParams(), { t, toast } = useApp(), nav = useNavigate()
  const [o, setO] = useState<Order | null>(null), [err, setErr] = useState(false)
  const load = () => api<Order>(`/orders/${id}/`).then(setO).catch(() => setErr(true))
  useEffect(() => { load() }, [id]) // eslint-disable-line
  if (err) return <div className="page narrow"><ErrorState onRetry={load} /></div>
  if (!o) return <div className="page narrow"><Skel h={200} /></div>
  const cancel = async () => { try { setO(await api<Order>(`/orders/${o.id}/cancel/`, { method: 'POST' })) } catch (e) { toast(e instanceof ApiError ? e.message : 'Xatolik', 'err') } }
  const pay = async () => { try { const r = await api<any>('/payments/initiate/', { method: 'POST', body: { order: o.id } }); if (r.mock) setO(await api<Order>('/payments/mock-confirm/', { method: 'POST', body: { order: o.id } })); else window.open(r.pay_url, '_blank') } catch (e) { toast(e instanceof ApiError ? e.message : 'Xatolik', 'err') } }
  return <div className="page narrow"><button className="back" onClick={() => nav(-1)}><I.back size={18} /> {t('my_orders')}</button>
    <h1>#{o.order_number}</h1>
    <div className="row" style={{ marginBottom: 14 }}><span className={'pill ' + scls(o.status)}>{t('S_' + o.status)}</span><span className={'pill ' + pcls(o.payment_status)}>{t('P_' + o.payment_status)}</span><span className="pill">{o.payment_method.toUpperCase()}</span></div>
    <div className="card-box"><ul className="timeline">{o.history.map((h, i) => <li key={i}><b>{t('S_' + h.new_status)}</b><div className="muted small">{fmt(h.created_at)}{h.note ? ` · ${h.note}` : ''}</div></li>)}</ul></div>
    <div className="card-box">{o.items.map(i => <div className="row" key={i.id} style={{ marginBottom: 10 }}><img src={img(i.image_snapshot)} alt="" style={{ width: 52, height: 64, objectFit: 'cover', borderRadius: 8 }} />
      <div className="grow"><b style={{ fontSize: 13.5 }}>{i.product_snapshot}</b><div className="muted small">{i.color_snapshot} · {i.size_snapshot} × {i.quantity}</div></div><b>{money(Number(i.unit_price) * i.quantity)}</b></div>)}
      <div className="sum" style={{ margin: 0 }}><div className="r"><span>{t('subtotal')}</span><span>{money(o.subtotal)}</span></div>
        {Number(o.discount_total) > 0 && <div className="r"><span>{t('discount')}</span><span>−{money(o.discount_total)}</span></div>}
        <div className="r"><span>{t('delivery')}</span><span>{Number(o.delivery_fee) ? money(o.delivery_fee) : t('free')}</span></div>
        <div className="r t"><span>{t('total')}</span><span>{money(o.total)}</span></div></div></div>
    <div className="card-box small"><b>{o.delivery_type === 'PICKUP' ? t('pickup') : t('courier')}</b><div className="muted">{o.delivery_type === 'PICKUP' ? `${o.branch_name}, ${o.branch_address}` : `${o.address_snapshot.city}, ${o.address_snapshot.street} ${o.address_snapshot.house || ''}`}</div></div>
    {o.payment_method !== 'cash' && !['PAID', 'REFUNDED'].includes(o.payment_status) && !['CANCELLED', 'RETURNED'].includes(o.status) && <button className="btn gold" onClick={pay} style={{ marginBottom: 10 }}>{t('pay_now')}</button>}
    {o.status === 'NEW' && o.payment_status !== 'PAID' && <button className="btn ghost" onClick={cancel}>{t('cancel_order')}</button>}</div>
}

export function Profile() {
  const { t, user, setUser, setLang, lang, toast } = useApp()
  const [addrs, setAddrs] = useState<Address[]>([]), [phone, setPhone] = useState(user?.phone || ''), [name, setName] = useState(`${user?.first_name || ''} ${user?.last_name || ''}`.trim())
  useEffect(() => { api<Address[]>('/me/addresses/').then(setAddrs).catch(() => {}) }, [])
  const save = async () => {
    try { setUser(await api('/me/', { method: 'PATCH', body: { phone, first_name: name.split(' ')[0], last_name: name.split(' ').slice(1).join(' ') } })); toast('✓') }
    catch (e) { toast(e instanceof ApiError ? e.message : 'Xatolik', 'err') }
  }
  return <div className="page narrow"><h1>{t('profile')}</h1>
    <Link to="/orders" className="opt" style={{ justifyContent: 'space-between' }}><span className="row"><I.box /> <b>{t('my_orders')}</b></span><I.back size={16} /></Link>
    <div className="card-box" style={{ marginTop: 12 }}>
      <label className="field"><span>{t('name')}</span><input className="input" value={name} onChange={e => setName(e.target.value)} /></label>
      <label className="field"><span>{t('phone')}</span><input className="input" inputMode="tel" value={phone} onChange={e => setPhone(e.target.value)} /></label>
      <label className="row small" style={{ marginBottom: 12 }}><input type="checkbox" checked={!!user?.marketing_opt_in} onChange={async e => setUser(await api('/me/', { method: 'PATCH', body: { marketing_opt_in: e.target.checked } }))} /> {t('marketing')}</label>
      <button className="btn sm" onClick={save}>{t('save')}</button></div>
    <div className="card-box"><b>{t('language')}</b><div className="chips" style={{ marginTop: 10 }}>{(['uz', 'ru'] as const).map(l => <button key={l} className={'chip' + (lang === l ? ' on' : ' line')} onClick={() => setLang(l)}>{l === 'uz' ? "O'zbekcha" : 'Русский'}</button>)}</div></div>
    <div className="card-box"><b>{t('addresses')}</b>{addrs.length === 0 && <div className="muted small" style={{ marginTop: 6 }}>—</div>}
      {addrs.map(a => <div key={a.id} className="row between" style={{ marginTop: 10 }}><span className="small">{a.city}, {a.street} {a.house}</span>
        <button className="link" onClick={async () => { await api(`/me/addresses/${a.id}/`, { method: 'DELETE' }); setAddrs(addrs.filter(x => x.id !== a.id)) }}>{t('delete')}</button></div>)}</div>
    <div className="card-box"><b>{t('help')}</b><p className="muted small" style={{ marginBottom: 0 }}>{t('help_text')}</p></div></div>
}
