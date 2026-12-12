import { ev, t } from './i18n'
import { useEffect, useState } from 'react'
import { api, can, dt, money, Me, Page } from './api'
import { Drawer, Field, Modal, Pager, errMsg, useToast, fieldMsg } from './ui'

/** Minimal generic CRUD table + form driven by a field schema. */
export interface Col { k: string; label: string; type?: 'text' | 'number' | 'bool' | 'select' | 'datetime' | 'password' | 'textarea'; options?: string[]; list?: boolean; render?: (r: any) => any; req?: boolean }
export function Crud({ title, path, cols, me, module, init = {}, paged = false, canDelete = true, noAdd = false }: { noAdd?: boolean; title: string; path: string; cols: Col[]; me: Me; module: string; init?: any; paged?: boolean; canDelete?: boolean }) {
  const [rows, setRows] = useState<any[]>([]), [count, setCount] = useState(0), [offset, setOffset] = useState(0), [edit, setEdit] = useState<any>(null), [errs, setErrs] = useState<Record<string, any>>({}), toast = useToast(), w = can(me, module, true)
  const load = () => api<any>(`${path}${paged ? `?limit=20&offset=${offset}` : ''}`).then(r => { if (Array.isArray(r)) setRows(r); else { setRows((r as Page<any>).results); setCount(r.count) } }).catch(e => toast(errMsg(e), true))
  useEffect(() => { load() }, [offset]) // eslint-disable-line
  const save = async () => {
    setErrs({}); const body: any = { ...edit }
    cols.forEach(c => { if (c.type === 'datetime' && body[c.k] === '') body[c.k] = null; if (c.type === 'password' && !body[c.k]) delete body[c.k]; if (c.type === 'number' && body[c.k] === '') body[c.k] = null })
    try { edit.id ? await api(`${path}${edit.id}/`, { method: 'PATCH', body }) : await api(path, { method: 'POST', body }); toast('Saqlandi'); setEdit(null); load() } catch (e: any) { setErrs(e.fields || {}); toast(errMsg(e), true) }
  }
  const cell = (c: Col, r: any) => c.render ? c.render(r) : c.type === 'bool' ? (r[c.k] ? '✓' : '—') : c.type === 'datetime' ? (r[c.k] ? dt(r[c.k]) : '—') : String(r[c.k] ?? '')
  return <>
    <div className="row between"><h1>{title}</h1>{w && !noAdd && <button className="btn" onClick={() => setEdit({ ...init })}>{t('+ Qo\'shish')}</button>}</div>
    <div className="card" style={{ padding: 6 }}><table><thead><tr>{cols.filter(c => c.list !== false).map(c => <th key={c.k}>{c.label}</th>)}</tr></thead><tbody>
      {rows.map(r => <tr key={r.id} className="click" onClick={() => setEdit({ ...r, ...Object.fromEntries(cols.filter(c => c.type === 'datetime').map(c => [c.k, r[c.k] ? String(r[c.k]).slice(0, 16) : ''])) })}>{cols.filter(c => c.list !== false).map(c => <td key={c.k}>{cell(c, r)}</td>)}</tr>)}</tbody></table>
      {!rows.length && <div className="empty">{t('Bo\'sh')}</div>}</div>
    {paged && <Pager count={count} offset={offset} limit={20} onChange={setOffset} />}
    {edit && <Modal title={edit.id ? t('Tahrirlash') : t('Yangi')} onClose={() => setEdit(null)}><fieldset disabled={!w} style={{ border: 0, padding: 0, margin: 0 }}>
      {cols.map(c => <Field key={c.k} label={c.label} error={errs[c.k] ? fieldMsg(errs[c.k]) : undefined}>
        {c.type === 'bool' ? <input type="checkbox" checked={!!edit[c.k]} onChange={e => setEdit({ ...edit, [c.k]: e.target.checked })} />
          : c.type === 'select' ? <select className="input" value={edit[c.k] ?? ''} onChange={e => setEdit({ ...edit, [c.k]: e.target.value })}><option value="">—</option>{c.options!.map(o => <option key={o} value={o}>{ev(o)}</option>)}</select>
            : c.type === 'textarea' ? <textarea className="input" rows={6} value={edit[c.k] ?? ''} onChange={e => setEdit({ ...edit, [c.k]: e.target.value })} />
            : <input className="input" type={c.type === 'datetime' ? 'datetime-local' : c.type === 'password' ? 'password' : c.type === 'number' ? 'number' : 'text'} value={edit[c.k] ?? ''} onChange={e => setEdit({ ...edit, [c.k]: e.target.value })} />}</Field>)}
      {w && <div className="row"><button className="btn" onClick={save}>{t('Saqlash')}</button>{edit.id && canDelete && <button className="btn danger" onClick={async () => { if (confirm(t('O\'chirilsinmi?'))) { try { await api(`${path}${edit.id}/`, { method: 'DELETE' }); setEdit(null); load() } catch (e) { toast(errMsg(e), true) } } }}>{t('O\'chirish')}</button>}</div>}</fieldset></Modal>}</>
}
export { money }
