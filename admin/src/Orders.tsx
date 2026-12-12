import { ev, t } from './i18n'
import { useCallback, useEffect, useState } from 'react'
import { api, can, dt, download, money, Me, Page } from './api'
import { Drawer, Modal, Pager, Pill, errMsg, useToast } from './ui'

const NEXT: Record<string, string[]> = { NEW: ['CONFIRMED', 'CANCELLED'], CONFIRMED: ['PREPARING', 'CANCELLED'], PREPARING: ['READY', 'CANCELLED'], READY: ['IN_DELIVERY', 'COMPLETED', 'CANCELLED'], IN_DELIVERY: ['DELIVERED', 'CANCELLED', 'RETURNED'], DELIVERED: ['COMPLETED', 'RETURNED'], COMPLETED: ['RETURNED'], CANCELLED: [], RETURNED: [] }

export default function Orders({ me }: { me: Me }) {
  const [f, setF] = useState({ q: '', status: '', payment_status: '', delivery_type: '', date_from: '', date_to: '' })
  const [data, setData] = useState<Page<any> | null>(null), [offset, setOffset] = useState(0), [open, setOpen] = useState<number | null>(null), toast = useToast()
  const qs = useCallback(() => new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString(), [f])
  const load = useCallback(() => { api(`/admin/orders/?${qs()}&limit=20&offset=${offset}`).then(setData).catch(e => toast(errMsg(e), true)) }, [qs, offset]) // eslint-disable-line
  useEffect(load, [load])
  const S = (k: keyof typeof f, opts: string[], ph: string) => <select className="input" style={{ width: 150 }} value={f[k]} onChange={e => { setOffset(0); setF({ ...f, [k]: e.target.value }) }}><option value="">{ph}</option>{opts.map(o => <option key={o} value={o}>{ev(o)}</option>)}</select>
  return <>
    <div className="row between"><h1>{t('Buyurtmalar')}</h1><button className="btn ghost" onClick={() => download(`/admin/orders/export/?${qs()}`, 'orders.csv')}>{t('CSV eksport')}</button></div>
    <div className="row wrap" style={{ marginBottom: 14 }}>
      <input className="input" style={{ width: 220 }} placeholder={t('Raqam / ism / telefon')} value={f.q} onChange={e => { setOffset(0); setF({ ...f, q: e.target.value }) }} />
      {S('status', Object.keys(NEXT), t('Holat'))}{S('payment_status', ['PENDING', 'PROCESSING', 'PAID', 'FAILED', 'CANCELLED', 'REFUNDED', 'PARTIALLY_REFUNDED'], t('To\'lov'))}{S('delivery_type', ['COURIER', 'PICKUP'], t('Yetkazish'))}
      <input className="input" type="date" style={{ width: 150 }} value={f.date_from} onChange={e => setF({ ...f, date_from: e.target.value })} /><input className="input" type="date" style={{ width: 150 }} value={f.date_to} onChange={e => setF({ ...f, date_to: e.target.value })} />
    </div>
    <div className="card" style={{ padding: 6 }}><table><thead><tr><th>№</th><th>{t('Sana')}</th><th>{t('Mijoz')}</th><th>{t('Holat')}</th><th>{t('To\'lov')}</th><th>{t('Usul')}</th><th>{t('Jami')}</th></tr></thead><tbody>
      {data?.results.map(o => <tr key={o.id} className="click" onClick={() => setOpen(o.id)}><td><b>{o.order_number}</b></td><td>{dt(o.created_at)}</td><td>{o.customer}<div className="mut sm">{o.contact_phone}</div></td><td><Pill s={o.status} /></td><td><Pill s={o.payment_status} /> <span className="mut sm">{ev(o.payment_method)}</span></td><td>{ev(o.delivery_type)}</td><td><b>{money(o.total)}</b></td></tr>)}
    </tbody></table>{data && !data.results.length && <div className="empty">{t('Buyurtma topilmadi')}</div>}</div>
    {data && <Pager count={data.count} offset={offset} limit={20} onChange={setOffset} />}
    {open && <OrderDrawer id={open} me={me} onClose={() => { setOpen(null); load() }} />}</>
}

function OrderDrawer({ id, me, onClose }: { id: number; me: Me; onClose: () => void }) {
  const [o, setO] = useState<any>(null), [note, setNote] = useState(''), [stNote, setStNote] = useState(''), [refund, setRefund] = useState<string | null>(null), toast = useToast()
  useEffect(() => { api(`/admin/orders/${id}/`).then(r => { setO(r); setNote(r.internal_note) }) }, [id])
  const act = async (fn: () => Promise<any>, ok = t('Saqlandi')) => { try { setO(await fn()); toast(ok) } catch (e) { toast(errMsg(e), true) } }
  if (!o) return <Drawer title="…" onClose={onClose}><div className="empty">{t('Yuklanmoqda…')}</div></Drawer>
  const w = can(me, 'orders', true)
  return <Drawer title={o.order_number} onClose={onClose}>
    <div className="row wrap" style={{ marginBottom: 14 }}><Pill s={o.status} /><Pill s={o.payment_status} /><span className="pill">{ev(o.payment_method)}</span><span className="pill">{ev(o.delivery_type)}</span></div>
    {w && NEXT[o.status].length > 0 && <div className="card" style={{ marginBottom: 14 }}><b>{t('Holatni o\'zgartirish')}</b>
      <input className="input" style={{ margin: '8px 0' }} placeholder={t('Izoh (ixtiyoriy)')} value={stNote} onChange={e => setStNote(e.target.value)} />
      <div className="row wrap">{NEXT[o.status].map(s => <button key={s} className={'btn sm' + (s === 'CANCELLED' || s === 'RETURNED' ? ' danger' : '')} onClick={() => { if (['CANCELLED', 'RETURNED'].includes(s) && !confirm(`${ev(s)}?`)) return; act(() => api(`/admin/orders/${id}/status/`, { method: 'PATCH', body: { status: s, note: stNote } })).then(() => setStNote('')) }}>→ {ev(s)}</button>)}</div></div>}
    {w && o.payment_method === 'cash' && o.payment_status !== 'PAID' && !['CANCELLED', 'RETURNED'].includes(o.status) && <button className="btn gold" style={{ marginBottom: 14 }} onClick={() => confirm(t('Naqd pul qabul qilindimi?')) && act(() => api(`/admin/orders/${id}/cash-received/`, { method: 'POST' }), t('Naqd qabul qilindi'))}>{t('Naqd pul qabul qilindi')}</button>}
    {w && ['PAID', 'PARTIALLY_REFUNDED'].includes(o.payment_status) && <button className="btn ghost" style={{ marginBottom: 14, marginLeft: 8 }} onClick={() => setRefund(String(Number(o.total) - Number(o.refunded_total)))}>{t('Qaytarish (refund)')}</button>}
    <div className="card" style={{ marginBottom: 14 }}><b>{t('Mijoz')}</b><div>{o.contact_name} · {o.contact_phone}</div><div className="mut sm">TG: {o.customer?.telegram_username ? '@' + o.customer.telegram_username : o.customer?.telegram_id}</div>
      <div style={{ marginTop: 6 }}>{o.delivery_type === 'PICKUP' ? `${t('Olib ketish:')} ${o.branch_name}, ${o.branch_address}` : `${o.address_snapshot.city || ''}, ${o.address_snapshot.street || ''} ${o.address_snapshot.house || ''} ${o.address_snapshot.apartment || ''}`}</div>{o.address_snapshot?.lat != null && <div><a href={`https://www.openstreetmap.org/?mlat=${o.address_snapshot.lat}&mlon=${o.address_snapshot.lng}#map=17/${o.address_snapshot.lat}/${o.address_snapshot.lng}`} target="_blank" rel="noopener noreferrer">📍 {t('Xaritada ko\'rish')}</a></div>}{o.customer_comment && <div className="mut sm">“{o.customer_comment}”</div>}</div>
    <div className="card" style={{ marginBottom: 14 }}><table><tbody>{o.items.map((i: any) => <tr key={i.id}><td>{i.product_snapshot}<div className="mut sm">{i.sku_snapshot} · {i.color_snapshot}/{i.size_snapshot}</div></td><td>{i.quantity} × {money(i.unit_price)}</td><td><b>{money(i.line_total)}</b></td></tr>)}</tbody></table>
      <div style={{ textAlign: 'right', marginTop: 8 }}>{t('Mahsulotlar')}: {money(o.subtotal)}<br />{t('Chegirma')}{o.promo_code ? ` (${o.promo_code})` : ''}: −{money(o.discount_total)}<br />{t('Yetkazish')}: {money(o.delivery_fee)}<br /><b style={{ fontSize: 17 }}>{t('Jami')}: {money(o.total)}</b>{Number(o.refunded_total) > 0 && <><br />{t('Qaytarilgan:')} {money(o.refunded_total)}</>}</div></div>
    <div className="card" style={{ marginBottom: 14 }}><b>{t('Ichki izoh (mijozga ko\'rinmaydi)')}</b><textarea className="input" style={{ margin: '8px 0' }} value={note} onChange={e => setNote(e.target.value)} disabled={!w} />{w && <button className="btn sm" onClick={() => act(() => api(`/admin/orders/${id}/note/`, { method: 'POST', body: { note } }))}>{t('Saqlash')}</button>}</div>
    <div className="card"><b>{t('Tarix')}</b><ul className="tl" style={{ marginTop: 10 }}>{o.history.map((h: any, i: number) => <li key={i}><b>{ev(h.new_status)}</b> <span className="mut sm">{dt(h.created_at)} {h.staff_name && `· ${h.staff_name}`}</span>{h.note && <div className="sm">{h.note}</div>}</li>)}</ul></div>
    {refund !== null && <Modal title={t('Qaytarish (refund)')} onClose={() => setRefund(null)}><label className="field"><span>{t('Summa')}</span><input className="input" value={refund} onChange={e => setRefund(e.target.value.replace(/\D/g, ''))} /></label>
      <div className="mut sm" style={{ marginBottom: 10 }}>{t('Provayder orqali pul qaytarish alohida (merchant kabinetida) bajariladi; bu yerda faqat hisobga olinadi.')}</div>
      <button className="btn" onClick={() => act(() => api(`/admin/orders/${id}/refund/`, { method: 'POST', body: { amount: refund } }), t('Refund yozildi')).then(() => setRefund(null))}>{t('Tasdiqlash')}</button></Modal>}
  </Drawer>
}
