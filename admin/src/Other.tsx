import { useEffect, useState } from 'react'
import { api, dt, money, Me, Page } from './api'
import { Crud } from './Crud'
import { Pager, Pill, errMsg, useToast } from './ui'

export function Customers() {
  const [seg, setSeg] = useState(''), [q, setQ] = useState(''), [offset, setOffset] = useState(0), [d, setD] = useState<Page<any> | null>(null), toast = useToast()
  useEffect(() => { api(`/admin/customers/?segment=${seg}&q=${encodeURIComponent(q)}&limit=20&offset=${offset}`).then(setD).catch(e => toast(errMsg(e), true)) }, [seg, q, offset]) // eslint-disable-line
  return <><h1>Mijozlar (CRM)</h1>
    <div className="row wrap" style={{ marginBottom: 14 }}><div className="tabs" style={{ margin: 0 }}>{[['', 'Hammasi'], ['new', 'Yangi'], ['active', 'Faol'], ['repeat', 'Takroriy']].map(([k, l]) => <button key={k} className={'tab' + (seg === k ? ' on' : '')} onClick={() => { setSeg(k); setOffset(0) }}>{l}</button>)}</div>
      <input className="input" style={{ width: 240 }} placeholder="Ism / telefon / @username" value={q} onChange={e => { setQ(e.target.value); setOffset(0) }} /></div>
    <div className="card" style={{ padding: 6 }}><table><thead><tr><th>Mijoz</th><th>Telefon</th><th>Telegram</th><th>Til</th><th>Buyurtmalar</th><th>Xarid summasi</th><th>Segment</th><th>Qo'shilgan</th></tr></thead><tbody>
      {d?.results.map(c => <tr key={c.id}><td><b>{`${c.first_name} ${c.last_name}`.trim() || '—'}</b></td><td>{c.phone || '—'}</td><td>{c.telegram_username ? '@' + c.telegram_username : c.telegram_id}</td><td>{c.language}</td><td>{c.orders_count}</td><td>{money(c.spent)}</td><td><Pill s={c.segment} /></td><td>{dt(c.joined)}</td></tr>)}</tbody></table>
      {d && !d.results.length && <div className="empty">Mijoz yo'q</div>}</div>
    {d && <Pager count={d.count} offset={offset} limit={20} onChange={setOffset} />}</>
}

export function Marketing({ me }: { me: Me }) {
  const [tab, setTab] = useState('promo')
  return <><div className="tabs"><button className={'tab' + (tab === 'promo' ? ' on' : '')} onClick={() => setTab('promo')}>Promokodlar</button><button className={'tab' + (tab === 'banner' ? ' on' : '')} onClick={() => setTab('banner')}>Bannerlar</button></div>
    {tab === 'promo' ? <Crud key="p" title="Promokodlar" path="/admin/promos/" me={me} module="marketing" paged init={{ discount_type: 'percent', per_user_limit: 1, min_order_total: 0, is_active: true }} cols={[
      { k: 'code', label: 'Kod' }, { k: 'discount_type', label: 'Tur', type: 'select', options: ['percent', 'fixed'] }, { k: 'value', label: 'Qiymat', type: 'number' }, { k: 'min_order_total', label: 'Min. summa', type: 'number' },
      { k: 'usage_limit', label: 'Limit', type: 'number' }, { k: 'per_user_limit', label: 'Foydalanuvchiga', type: 'number', list: false }, { k: 'used', label: 'Ishlatilgan', list: true, render: r => r.used, type: 'number' },
      { k: 'starts_at', label: 'Boshlanish', type: 'datetime' }, { k: 'ends_at', label: 'Tugash', type: 'datetime' }, { k: 'is_active', label: 'Faol', type: 'bool' }]} />
      : <Crud key="b" title="Bannerlar" path="/admin/banners/" me={me} module="marketing" init={{ link_type: 'none', is_active: true, sort_order: 0 }} cols={[
        { k: 'title', label: 'Sarlavha' }, { k: 'subtitle', label: 'Qo\'shimcha' }, { k: 'link_type', label: 'Havola turi', type: 'select', options: ['none', 'category', 'product'] }, { k: 'link_value', label: 'Havola (slug/id)' },
        { k: 'sort_order', label: 'Tartib', type: 'number' }, { k: 'starts_at', label: 'Boshlanish', type: 'datetime', list: false }, { k: 'ends_at', label: 'Tugash', type: 'datetime', list: false }, { k: 'is_active', label: 'Faol', type: 'bool' }]} />}</>
}

export function Settings({ me }: { me: Me }) {
  const [tab, setTab] = useState('staff')
  const tabs: [string, string][] = [['staff', 'Xodimlar'], ['branches', 'Filiallar'], ['warehouses', 'Omborlar'], ['tariffs', 'Yetkazish tarifi'], ['cats', 'Kategoriyalar'], ['brands', 'Brendlar'], ['audit', 'Audit jurnali']]
  const roles = ['super_admin', 'admin', 'operator', 'product_manager', 'warehouse', 'analyst']
  return <><h1>Sozlamalar</h1><div className="tabs">{tabs.map(([k, l]) => <button key={k} className={'tab' + (tab === k ? ' on' : '')} onClick={() => setTab(k)}>{l}</button>)}</div>
    {tab === 'staff' && <Crud key="s" title="Xodimlar" path="/admin/staff/" me={me} module="staff" init={{ role: 'operator', is_active: true }} cols={[{ k: 'username', label: 'Login' }, { k: 'first_name', label: 'Ism' }, { k: 'last_name', label: 'Familiya', list: false }, { k: 'role', label: 'Rol', type: 'select', options: roles, list: false }, { k: 'role_name', label: 'Rol', render: r => <Pill s={r.role_name || ''} /> }, { k: 'password', label: 'Parol (min 8)', type: 'password', list: false }, { k: 'is_active', label: 'Faol', type: 'bool' }]} />}
    {tab === 'branches' && <Crud key="b" title="Filiallar" path="/admin/branches/" me={me} module="delivery" init={{ is_active: true }} cols={[{ k: 'name', label: 'Nomi' }, { k: 'address', label: 'Manzil' }, { k: 'phone', label: 'Telefon' }, { k: 'is_active', label: 'Faol', type: 'bool' }]} />}
    {tab === 'warehouses' && <Crud key="w" title="Omborlar" path="/admin/warehouses/" me={me} module="inventory" init={{ is_active: true }} cols={[{ k: 'name', label: 'Nomi' }, { k: 'code', label: 'Kod' }, { k: 'branch', label: 'Filial (id)', type: 'number' }, { k: 'is_active', label: 'Faol', type: 'bool' }]} />}
    {tab === 'tariffs' && <Crud key="t" title="Yetkazish tariflari" path="/admin/tariffs/" me={me} module="delivery" init={{ is_active: true, fee: 25000 }} cols={[{ k: 'name', label: 'Nomi' }, { k: 'region', label: 'Hudud/shahar (bo\'sh = standart)' }, { k: 'fee', label: 'Narx', type: 'number' }, { k: 'free_from', label: 'Bepul (dan)', type: 'number' }, { k: 'eta_text', label: 'Muddat' }, { k: 'is_active', label: 'Faol', type: 'bool' }]} />}
    {tab === 'cats' && <Crud key="c" title="Kategoriyalar" path="/admin/categories/" me={me} module="catalog" init={{ is_active: true, sort_order: 0 }} cols={[{ k: 'name_uz', label: 'Nomi (uz)' }, { k: 'name_ru', label: 'Nomi (ru)' }, { k: 'slug', label: 'Slug' }, { k: 'parent', label: 'Ota (id)', type: 'number' }, { k: 'sort_order', label: 'Tartib', type: 'number' }, { k: 'is_active', label: 'Faol', type: 'bool' }]} />}
    {tab === 'brands' && <Crud key="br" title="Brendlar" path="/admin/brands/" me={me} module="catalog" init={{ is_active: true }} cols={[{ k: 'name', label: 'Nomi' }, { k: 'slug', label: 'Slug' }, { k: 'logo', label: 'Logo URL', list: false }, { k: 'is_active', label: 'Faol', type: 'bool' }]} />}
    {tab === 'audit' && <Audit />}</>
}

function Audit() {
  const [d, setD] = useState<Page<any> | null>(null), [offset, setOffset] = useState(0), toast = useToast()
  useEffect(() => { api(`/admin/audit/?limit=30&offset=${offset}`).then(setD).catch(e => toast(errMsg(e), true)) }, [offset]) // eslint-disable-line
  return <><div className="card" style={{ padding: 6 }}><table><thead><tr><th>Sana</th><th>Xodim</th><th>Amal</th><th>Obyekt</th><th>O'zgarish</th><th>IP</th></tr></thead><tbody>
    {d?.results.map(a => <tr key={a.id}><td>{dt(a.created_at)}</td><td>{a.actor_name}</td><td><span className="pill info">{a.action}</span></td><td>{a.object_type} #{a.object_id}</td><td className="sm mut">{a.before ? JSON.stringify(a.before) : ''} {a.after ? '→ ' + JSON.stringify(a.after) : ''}</td><td className="sm">{a.ip}</td></tr>)}</tbody></table></div>
    {d && <Pager count={d.count} offset={offset} limit={30} onChange={setOffset} />}</>
}
