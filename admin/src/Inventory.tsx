import { ev, t } from './i18n'
import { useCallback, useEffect, useState } from 'react'
import { api, can, dt, Me, Page } from './api'
import { Field, Modal, Pager, errMsg, useToast } from './ui'

export default function Inventory({ me }: { me: Me }) {
  const [tab, setTab] = useState<'stock' | 'moves'>('stock'), [q, setQ] = useState(''), [low, setLow] = useState(false), [offset, setOffset] = useState(0)
  const [data, setData] = useState<Page<any> | null>(null), [mv, setMv] = useState<any>(null), [whs, setWhs] = useState<any[]>([]), toast = useToast(), w = can(me, 'inventory', true)
  const load = useCallback(() => { api(tab === 'stock' ? `/admin/inventory/?q=${encodeURIComponent(q)}&low=${low ? 1 : 0}&limit=25&offset=${offset}` : `/admin/inventory/movements/?limit=25&offset=${offset}`).then(setData).catch(e => toast(errMsg(e), true)) }, [tab, q, low, offset]) // eslint-disable-line
  useEffect(load, [load]); useEffect(() => { api('/admin/warehouses/').then(setWhs).catch(() => {}) }, [])
  return <>
    <div className="row between"><h1>{t('Ombor')}</h1></div>
    <div className="tabs"><button className={'tab' + (tab === 'stock' ? ' on' : '')} onClick={() => { setTab('stock'); setOffset(0) }}>{t('Qoldiqlar')}</button><button className={'tab' + (tab === 'moves' ? ' on' : '')} onClick={() => { setTab('moves'); setOffset(0) }}>{t('Harakatlar jurnali')}</button></div>
    {tab === 'stock' && <div className="row" style={{ marginBottom: 14 }}><input className="input" style={{ width: 260 }} placeholder={t('SKU yoki nom')} value={q} onChange={e => { setOffset(0); setQ(e.target.value) }} /><label className="row sm"><input type="checkbox" checked={low} onChange={e => { setOffset(0); setLow(e.target.checked) }} />{t('Kam qolgan')}</label></div>}
    <div className="card" style={{ padding: 6 }}>{tab === 'stock' ? <table><thead><tr><th>{t('Mahsulot')}</th><th>{t('SKU')}</th><th>{t('Rang/O\'lcham')}</th><th>{t('Ombor')}</th><th>{t('Qoldiq')}</th><th>{t('Rezerv')}</th><th>{t('Mavjud')}</th><th></th></tr></thead><tbody>
      {data?.results.map(r => <tr key={r.id}><td>{r.product}</td><td>{r.sku}</td><td>{r.color} / {r.size}</td><td>{r.warehouse_code}</td><td>{r.quantity}</td><td>{r.reserved_quantity}</td><td><span className={'pill ' + (r.available <= 3 ? 'bad' : 'ok')}>{r.available}</span></td>
        <td>{w && <button className="btn ghost sm" onClick={() => setMv({ variant: r.variant, warehouse: r.warehouse, type: 'IN', quantity: '', note: '', label: `${r.product} ${r.color}/${r.size}`, current: r.quantity })}>{t('Harakat')}</button>}</td></tr>)}</tbody></table>
      : <table><thead><tr><th>{t('Sana')}</th><th>{t('SKU')}</th><th>{t('Tur')}</th><th>{t('Miqdor')}</th><th>{t('Ref')}</th><th>{t('Xodim')}</th><th>{t('Izoh')}</th></tr></thead><tbody>{data?.results.map(r => <tr key={r.id}><td>{dt(r.created_at)}</td><td>{r.sku}</td><td><span className="pill info">{ev(r.type)}</span></td><td>{r.quantity}</td><td>{r.reference}</td><td>{r.staff_name}</td><td>{r.note}</td></tr>)}</tbody></table>}
      {data && !data.results.length && <div className="empty">{t('Ma\'lumot yo\'q')}</div>}</div>
    {data && <Pager count={data.count} offset={offset} limit={25} onChange={setOffset} />}
    {mv && <Modal title={mv.label} onClose={() => setMv(null)}>
      <Field label={t('Turi')}><select className="input" value={mv.type} onChange={e => setMv({ ...mv, type: e.target.value })}><option value="IN">{t('IN — kirim')}</option><option value="OUT">{t('OUT — chiqim/spisaniye')}</option><option value="ADJUST">{t('ADJUST — tuzatish (±)')}</option><option value="COUNT">{t('COUNT — inventarizatsiya (sanalgan qoldiq)')}</option></select></Field>
      <Field label={mv.type === 'COUNT' ? `Sanalgan miqdor (tizimda: ${mv.current})` : t('Miqdor')}><input className="input" type="number" value={mv.quantity} onChange={e => setMv({ ...mv, quantity: e.target.value })} /></Field>
      <Field label={t('Izoh')}><input className="input" value={mv.note} onChange={e => setMv({ ...mv, note: e.target.value })} /></Field>
      <button className="btn" disabled={mv.quantity === ''} onClick={async () => { try { await api('/admin/inventory/movement/', { method: 'POST', body: { variant: mv.variant, warehouse: mv.warehouse, type: mv.type, quantity: Number(mv.quantity), note: mv.note } }); toast('Saqlandi'); setMv(null); load() } catch (e) { toast(errMsg(e), true) } }}>{t('Saqlash')}</button></Modal>}</>
}
