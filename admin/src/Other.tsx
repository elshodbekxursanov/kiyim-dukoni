import { ev, t } from './i18n'
import { useEffect, useState } from 'react'
import { api, dt, money, Me, Page } from './api'
import { Crud } from './Crud'
import { Field, Pager, Pill, errMsg, useToast } from './ui'

export function Customers() {
  const [seg, setSeg] = useState(''), [q, setQ] = useState(''), [offset, setOffset] = useState(0), [d, setD] = useState<Page<any> | null>(null), toast = useToast()
  useEffect(() => { api(`/admin/customers/?segment=${seg}&q=${encodeURIComponent(q)}&limit=20&offset=${offset}`).then(setD).catch(e => toast(errMsg(e), true)) }, [seg, q, offset]) // eslint-disable-line
  return <><h1>{t('Mijozlar (CRM)')}</h1>
    <div className="row wrap" style={{ marginBottom: 14 }}><div className="tabs" style={{ margin: 0 }}>{[['', t('Hammasi')], ['new', t('Yangi')], ['active', t('Faol')], ['repeat', t('Takroriy')]].map(([k, l]) => <button key={k} className={'tab' + (seg === k ? ' on' : '')} onClick={() => { setSeg(k); setOffset(0) }}>{l}</button>)}</div>
      <input className="input" style={{ width: 240 }} placeholder={t('Ism / telefon / @username')} value={q} onChange={e => { setQ(e.target.value); setOffset(0) }} /></div>
    <div className="card" style={{ padding: 6 }}><table><thead><tr><th>{t('Mijoz')}</th><th>{t('Telefon')}</th><th>{t('Telegram')}</th><th>{t('Til')}</th><th>{t('Buyurtmalar')}</th><th>{t('Xarid summasi')}</th><th>{t('Segment')}</th><th>{t('Qo\'shilgan')}</th></tr></thead><tbody>
      {d?.results.map(c => <tr key={c.id}><td><b>{`${c.first_name} ${c.last_name}`.trim() || '—'}</b></td><td>{c.phone || '—'}</td><td>{c.telegram_username ? '@' + c.telegram_username : c.telegram_id}</td><td>{String(c.language).toUpperCase()}</td><td>{c.orders_count}</td><td>{money(c.spent)}</td><td><Pill s={c.segment} /></td><td>{dt(c.joined)}</td></tr>)}</tbody></table>
      {d && !d.results.length && <div className="empty">{t('Mijoz yo\'q')}</div>}</div>
    {d && <Pager count={d.count} offset={offset} limit={20} onChange={setOffset} />}</>
}

function SiteInfo({ me }: { me: Me }) {
  const [d, setD] = useState<any>(null), [busy, setBusy] = useState(false), toast = useToast(), w = me.role === 'super_admin' || me.role === 'admin'
  useEffect(() => { api('/admin/site-settings/').then(setD).catch(e => toast(errMsg(e), true)) }, []) // eslint-disable-line
  if (!d) return <div className="mut">{t('Yuklanmoqda…')}</div>
  const F = (k: string, label: string, ph = '') => <Field label={label}><input className="input" placeholder={ph} value={d[k] ?? ''} onChange={e => setD({ ...d, [k]: e.target.value })} disabled={!w} /></Field>
  const save = async () => { setBusy(true); try { setD(await api('/admin/site-settings/', { method: 'PATCH', body: d })); toast(t('Saqlandi')) } catch (e) { toast(errMsg(e), true) } setBusy(false) }
  return <div className="card" style={{ padding: 16, maxWidth: 720 }}>
    <h3 style={{ marginTop: 0 }}>{t('Aloqa ma\'lumotlari')}</h3><div className="grid2">{F('phone', t('Telefon'), '+998 90 123 45 67')}{F('email', t('Email'))}{F('work_hours', t('Ish vaqti'), '9:00 - 21:00')}{F('maps_url', t('Xarita havolasi'), 'https://maps.google.com/...')}</div>
    <div className="grid2">{F('address_uz', t('Manzil (uz)'))}{F('address_ru', t('Manzil (ru)'))}{F('address_en', t('Manzil (en)'))}</div>
    <h3>{t('Ijtimoiy tarmoqlar')}</h3><div className="grid2">{F('instagram_url', 'Instagram', 'https://instagram.com/...')}{F('telegram_url', 'Telegram', 'https://t.me/...')}{F('facebook_url', 'Facebook')}{F('youtube_url', 'YouTube')}{F('tiktok_url', 'TikTok')}</div>
    {w && <button className="btn" disabled={busy} onClick={save}>{t('Saqlash')}</button>}</div>
}

export function Marketing({ me }: { me: Me }) {
  const [tab, setTab] = useState('promo')
  const tabs: [string, string][] = [['promo', t('Promokodlar')], ['banner', t('Bannerlar')], ['reviews', t('Sharhlar')], ['contacts', t('Xabarlar')], ['subs', t('Obunachilar')], ['site', t('Sayt ma\'lumotlari')], ['pages', t('Sahifalar')]]
  return <><div className="tabs">{tabs.map(([k, l]) => <button key={k} className={'tab' + (tab === k ? ' on' : '')} onClick={() => setTab(k)}>{l}</button>)}</div>
    {tab === 'site' && <SiteInfo me={me} />}
    {tab === 'pages' && <Crud key="pg" title={t('Sahifalar')} path="/admin/pages/" me={me} module="marketing" init={{ is_active: true, sort_order: 0 }} cols={[{ k: 'slug', label: t('Havola (slug)') }, { k: 'title_uz', label: t('Sarlavha (uz)') }, { k: 'title_ru', label: t('Sarlavha (ru)'), list: false }, { k: 'title_en', label: t('Sarlavha (en)'), list: false }, { k: 'body_uz', label: t('Matn (uz)'), type: 'textarea', list: false }, { k: 'body_ru', label: t('Matn (ru)'), type: 'textarea', list: false }, { k: 'body_en', label: t('Matn (en)'), type: 'textarea', list: false }, { k: 'sort_order', label: t('Tartib'), type: 'number' }, { k: 'is_active', label: t('Faol'), type: 'bool' }]} />}
    {tab === 'reviews' && <Crud key="r" title={t('Mijoz sharhlari')} path="/admin/reviews/" me={me} module="marketing" paged noAdd cols={[{ k: 'product_name', label: t('Mahsulot'), list: true, render: r => r.product_name, type: 'text' }, { k: 'author_name', label: t('Muallif'), list: true, render: r => r.author_name }, { k: 'rating', label: t('Baho'), list: true, render: r => '★'.repeat(r.rating) }, { k: 'comment', label: t('Sharh'), list: true, render: r => r.comment }, { k: 'is_approved', label: t('Ko\'rsatilsin'), type: 'bool' }]} />}
    {tab === 'contacts' && <Crud key="c" title={t('Aloqa xabarlari')} path="/admin/contacts/" me={me} module="marketing" paged noAdd cols={[{ k: 'name', label: t('Ism'), render: r => r.name }, { k: 'email', label: t('Email'), render: r => r.email }, { k: 'phone', label: t('Telefon'), render: r => r.phone }, { k: 'message', label: t('Xabar'), render: r => r.message }, { k: 'created_at', label: t('Sana'), type: 'datetime', list: false }, { k: 'is_processed', label: t('Ko\'rib chiqildi'), type: 'bool' }]} />}
    {tab === 'subs' && <Crud key="s" title={t('Yangilik obunachilari')} path="/admin/subscribers/" me={me} module="marketing" paged noAdd cols={[{ k: 'email', label: t('Email'), render: r => r.email }, { k: 'created_at', label: t('Sana'), render: r => dt(r.created_at) }]} />}
    {tab === 'promo' && <Crud key="p" title={t('Promokodlar')} path="/admin/promos/" me={me} module="marketing" paged init={{ discount_type: 'percent', per_user_limit: 1, min_order_total: 0, is_active: true }} cols={[
      { k: 'code', label: t('Kod') }, { k: 'discount_type', label: t('Tur'), type: 'select', options: ['percent', 'fixed'] }, { k: 'value', label: t('Qiymat'), type: 'number' }, { k: 'min_order_total', label: t('Min. summa'), type: 'number' },
      { k: 'usage_limit', label: t('Limit'), type: 'number' }, { k: 'per_user_limit', label: t('Foydalanuvchiga'), type: 'number', list: false }, { k: 'used', label: t('Ishlatilgan'), list: true, render: r => r.used, type: 'number' },
      { k: 'starts_at', label: t('Boshlanish'), type: 'datetime' }, { k: 'ends_at', label: t('Tugash'), type: 'datetime' }, { k: 'is_active', label: t('Faol'), type: 'bool' }]} />}
    {tab === 'banner' && <Crud key="b" title={t('Bannerlar')} path="/admin/banners/" me={me} module="marketing" init={{ link_type: 'none', is_active: true, sort_order: 0 }} cols={[
        { k: 'title', label: t('Sarlavha') }, { k: 'subtitle', label: t('Qo\'shimcha') }, { k: 'link_type', label: t('Havola turi'), type: 'select', options: ['none', 'category', 'product'] }, { k: 'link_value', label: t('Havola (slug/id)') },
        { k: 'sort_order', label: t('Tartib'), type: 'number' }, { k: 'starts_at', label: t('Boshlanish'), type: 'datetime', list: false }, { k: 'ends_at', label: t('Tugash'), type: 'datetime', list: false }, { k: 'is_active', label: t('Faol'), type: 'bool' }]} />}</>
}


export function Settings({ me }: { me: Me }) {
  const [tab, setTab] = useState('staff')
  const tabs: [string, string][] = [['staff', t('Xodimlar')], ['branches', t('Filiallar')], ['warehouses', t('Omborlar')], ['tariffs', t('Yetkazish tarifi')], ['cats', t('Kategoriyalar')], ['brands', t('Brendlar')], ['audit', t('Audit jurnali')]]
  const roles = ['super_admin', 'admin', 'operator', 'product_manager', 'warehouse', 'analyst']
  return <><h1>{t('Sozlamalar')}</h1><div className="tabs">{tabs.map(([k, l]) => <button key={k} className={'tab' + (tab === k ? ' on' : '')} onClick={() => setTab(k)}>{l}</button>)}</div>
    {tab === 'staff' && <Crud key="s" title={t('Xodimlar')} path="/admin/staff/" me={me} module="staff" init={{ role: 'operator', is_active: true }} cols={[{ k: 'username', label: t('Login') }, { k: 'first_name', label: t('Ism') }, { k: 'last_name', label: t('Familiya'), list: false }, { k: 'role', label: t('Rol'), type: 'select', options: roles, list: false }, { k: 'role_name', label: t('Rol'), render: r => <Pill s={r.role_name || ''} /> }, { k: 'password', label: t('Parol (min 8)'), type: 'password', list: false }, { k: 'is_active', label: t('Faol'), type: 'bool' }]} />}
    {tab === 'branches' && <Crud key="b" title={t('Filiallar')} path="/admin/branches/" me={me} module="delivery" init={{ is_active: true }} cols={[{ k: 'name', label: t('Nomi') }, { k: 'address', label: t('Manzil') }, { k: 'phone', label: t('Telefon') }, { k: 'is_active', label: t('Faol'), type: 'bool' }]} />}
    {tab === 'warehouses' && <Crud key="w" title={t('Omborlar')} path="/admin/warehouses/" me={me} module="inventory" init={{ is_active: true }} cols={[{ k: 'name', label: t('Nomi') }, { k: 'code', label: t('Kod') }, { k: 'branch', label: t('Filial (id)'), type: 'number' }, { k: 'is_active', label: t('Faol'), type: 'bool' }]} />}
    {tab === 'tariffs' && <Crud key="t" title={t('Yetkazish tariflari')} path="/admin/tariffs/" me={me} module="delivery" init={{ is_active: true, fee: 25000 }} cols={[{ k: 'name', label: t('Nomi') }, { k: 'region', label: t('Hudud/shahar (bo\'sh = standart)') }, { k: 'fee', label: t('Narx'), type: 'number' }, { k: 'free_from', label: t('Bepul (dan)'), type: 'number' }, { k: 'eta_text', label: t('Muddat') }, { k: 'is_active', label: t('Faol'), type: 'bool' }]} />}
    {tab === 'cats' && <Crud key="c" title={t('Kategoriyalar')} path="/admin/categories/" me={me} module="catalog" init={{ is_active: true, sort_order: 0 }} cols={[{ k: 'name_uz', label: t('Nomi (uz)') }, { k: 'name_ru', label: t('Nomi (ru)') }, { k: 'name_en', label: t('Nomi (en)'), list: false }, { k: 'slug', label: t('Slug') }, { k: 'parent', label: t('Ota (id)'), type: 'number' }, { k: 'sort_order', label: t('Tartib'), type: 'number' }, { k: 'is_active', label: t('Faol'), type: 'bool' }]} />}
    {tab === 'brands' && <Crud key="br" title={t('Brendlar')} path="/admin/brands/" me={me} module="catalog" init={{ is_active: true }} cols={[{ k: 'name', label: t('Nomi') }, { k: 'slug', label: t('Slug') }, { k: 'logo', label: t('Logo URL'), list: false }, { k: 'is_active', label: t('Faol'), type: 'bool' }]} />}
    {tab === 'audit' && <Audit />}</>
}

function Audit() {
  const [d, setD] = useState<Page<any> | null>(null), [offset, setOffset] = useState(0), toast = useToast()
  useEffect(() => { api(`/admin/audit/?limit=30&offset=${offset}`).then(setD).catch(e => toast(errMsg(e), true)) }, [offset]) // eslint-disable-line
  return <><div className="card" style={{ padding: 6 }}><table><thead><tr><th>{t('Sana')}</th><th>{t('Xodim')}</th><th>{t('Amal')}</th><th>{t('Obyekt')}</th><th>{t('O\'zgarish')}</th><th>IP</th></tr></thead><tbody>
    {d?.results.map(a => <tr key={a.id}><td>{dt(a.created_at)}</td><td>{a.actor_name}</td><td><span className="pill info">{ev(a.action)}</span></td><td>{a.object_type} #{a.object_id}</td><td className="sm mut">{a.before ? JSON.stringify(a.before) : ''} {a.after ? '→ ' + JSON.stringify(a.after) : ''}</td><td className="sm">{a.ip}</td></tr>)}</tbody></table></div>
    {d && <Pager count={d.count} offset={offset} limit={30} onChange={setOffset} />}</>
}
