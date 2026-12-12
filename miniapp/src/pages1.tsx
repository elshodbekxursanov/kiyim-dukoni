import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api, Category, Product, img, money, num, ApiError } from './api'
import { useApp } from './store'
import { Empty, ErrorState, GridSkel, I, ProductCard, Sheet, Skel } from './ui'

function useLoad<T>(path: string, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null), [err, setErr] = useState(false), [loading, setLoading] = useState(true)
  const load = useCallback(() => { setLoading(true); setErr(false); api<T>(path).then(setData).catch(() => setErr(true)).finally(() => setLoading(false)) }, [path]) // eslint-disable-line
  useEffect(load, [load, ...deps]) // eslint-disable-line
  return { data, err, loading, reload: load }
}
interface Page<T> { count: number; results: T[] }
interface BannerT { id: number; title: string; subtitle: string; image?: string; link_type: string; link_value: string }

export function Home() {
  const { t, cart } = useApp(), nav = useNavigate()
  const [q, setQ] = useState('')
  const banners = useLoad<BannerT[]>('/banners/')
  const newest = useLoad<Page<Product>>('/products/?sort=new&limit=8&is_new=true')
  const best = useLoad<Page<Product>>('/products/?sort=popular&limit=8&is_bestseller=true')
  const sale = useLoad<Page<Product>>('/products/?discounted=true&limit=8')
  const feat = useLoad<Page<Product>>('/products/?is_featured=true&limit=8')
  const go = (b: { link_type: string; link_value: string }) => b.link_type === 'category' ? nav(`/catalog?category=${b.link_value}`) : nav('/catalog')
  const Row = ({ title, r, to }: { title: string; r: ReturnType<typeof useLoad<Page<Product>>>; to: string }) => (
    r.err ? <ErrorState onRetry={r.reload} /> : (!r.loading && !r.data?.results.length) ? null :
      <div className="section"><div className="head"><h2>{title}</h2><Link className="link" to={to}>{t('see_all')}</Link></div>
        {r.loading ? <GridSkel /> : <div className="hscroll">{r.data!.results.map(p => <ProductCard key={p.id} p={p} />)}</div>}</div>)
  const list: BannerT[] = banners.data?.length ? banners.data : [{ id: 0, title: t('hero_title'), subtitle: t('hero_sub'), link_type: 'none', link_value: '' }]
  const shade = (g: string, u: string) => `linear-gradient(${g}),url(${img(u)})`
  return <>
    <div className="topbar">
      <span className="logo">VELORA</span>
      <form className="search" onSubmit={e => { e.preventDefault(); nav(`/catalog?q=${encodeURIComponent(q)}`) }}><I.search size={18} /><input value={q} onChange={e => setQ(e.target.value)} placeholder={t('search')} /></form>
      <Link to="/cart" className="iconbtn" aria-label="cart"><I.bag size={20} />{!!cart?.count && <span className="badge">{cart.count}</span>}</Link>
    </div>
    <div className="page" style={{ paddingTop: 6 }}>
      <div className="banners">
        {banners.loading ? <Skel h={230} /> : list.map(b =>
          <div key={b.id} className="hero" onClick={() => go(b)}
            style={b.image ? { backgroundImage: shade('90deg,#161512ee 0%,#161512aa 42%,#16151200 80%', b.image) } : undefined}>
            <span className="herotag">VELORA</span><p>{b.subtitle || t('hero_sub')}</p><h3>{b.title}</h3><span className="herobtn">{t('see_all')} →</span></div>)}
      </div>
      <div className="gender">
        <Link to="/catalog?gender=men" style={{ backgroundImage: shade('0deg,#161512cc,#16151200 55%', '/media/seed/men.jpg?v=3') }}>{t('men')}</Link>
        <Link to="/catalog?gender=women" style={{ backgroundImage: shade('0deg,#161512cc,#16151200 55%', '/media/seed/women.jpg?v=3') }}>{t('women')}</Link>
      </div>
      <Row title={t('new_arrivals')} r={newest} to="/catalog?is_new=true&sort=new" />
      <Row title={t('bestsellers')} r={best} to="/catalog?is_bestseller=true&sort=popular" />
      <Row title={t('sale')} r={sale} to="/catalog?discounted=true" />
      <Row title={t('featured')} r={feat} to="/catalog?is_featured=true" />
    </div></>
}

const SORTS = ['recommended', 'new', 'popular', 'price_asc', 'price_desc']
const SIZES = ['XS', 'S', 'M', 'L', 'XL', '46', '48', '50', '52']

export function Catalog() {
  const { t, lang } = useApp()
  const [sp, setSp] = useSearchParams()
  const cats = useLoad<Category[]>('/categories/')
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState(sp.get('q') || '')
  const [items, setItems] = useState<Product[]>([]), [count, setCount] = useState(0), [loading, setLoading] = useState(true), [err, setErr] = useState(false)
  const qs = useMemo(() => { const p = new URLSearchParams(sp); p.delete('limit'); return p.toString() }, [sp])

  const fetchPage = useCallback((offset: number) => {
    setLoading(true); setErr(false)
    api<Page<Product>>(`/products/?${qs}&limit=12&offset=${offset}`).then(r => { setCount(r.count); setItems(prev => offset ? [...prev, ...r.results] : r.results) }).catch(() => setErr(true)).finally(() => setLoading(false))
  }, [qs])
  useEffect(() => { fetchPage(0) }, [fetchPage])
  useEffect(() => { setSearch(sp.get('q') || '') }, [sp])

  const set = (k: string, v: string | null) => { const n = new URLSearchParams(sp); v ? n.set(k, v) : n.delete(k); setSp(n, { replace: true }) }
  const gender = sp.get('gender') || ''
  const roots = cats.data || []
  const sub = roots.find(c => c.slug === (gender === 'men' ? 'erkaklar' : gender === 'women' ? 'ayollar' : ''))?.children || []
  const active = ['category', 'brand', 'min_price', 'max_price', 'color', 'size', 'in_stock', 'discounted'].filter(k => sp.get(k)).length

  return <>
    <div className="topbar">
      <form className="search" onSubmit={e => { e.preventDefault(); set('q', search || null) }}><I.search size={18} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder={t('search')} /></form>
      <button className="iconbtn" aria-label="filters" onClick={() => setOpen(true)}><I.filter size={20} />{active > 0 && <span className="badge">{active}</span>}</button>
    </div>
    <div className="page" style={{ paddingTop: 4 }}>
      <div className="chips">
        {[['', 'all'], ['men', 'men'], ['women', 'women']].map(([v, k]) => <button key={v} className={'chip' + (gender === v ? ' on' : '')} onClick={() => { set('gender', v || null); set('category', null) }}>{t(k)}</button>)}
      </div>
      {sub.length > 0 && <div className="chips" style={{ marginTop: 8 }}>{sub.map(c => <button key={c.slug} className={'chip line' + (sp.get('category') === c.slug ? ' on' : '')} onClick={() => set('category', sp.get('category') === c.slug ? null : c.slug)}>{lang === 'ru' ? c.name_ru : c.name_uz}</button>)}</div>}
      <div className="row between" style={{ margin: '14px 0' }}>
        <span className="muted small">{count} {t('items')}</span>
        <select className="chip line" value={sp.get('sort') || 'recommended'} onChange={e => set('sort', e.target.value)} style={{ background: 'none' }}>
          {SORTS.map(s => <option key={s} value={s}>{t('s_' + s)}</option>)}</select>
      </div>
      {err ? <ErrorState onRetry={() => fetchPage(0)} /> : loading && !items.length ? <GridSkel /> : !items.length ? <Empty icon={<I.search />} title={t('nothing_found')} action={<button className="btn sm" onClick={() => setSp({})}>{t('reset')}</button>} /> :
        <><div className="grid">{items.map(p => <ProductCard key={p.id} p={p} />)}</div>
          {items.length < count && <button className="btn ghost" style={{ marginTop: 20 }} disabled={loading} onClick={() => fetchPage(items.length)}>{loading ? '...' : t('see_all')}</button>}</>}
    </div>
    {open && <FilterSheet sp={sp} onClose={() => setOpen(false)} onApply={n => { setSp(n, { replace: true }); setOpen(false) }} />}
  </>
}

function FilterSheet({ sp, onClose, onApply }: { sp: URLSearchParams; onClose: () => void; onApply: (p: URLSearchParams) => void }) {
  const { t } = useApp()
  const [f, setF] = useState(() => Object.fromEntries(sp.entries()))
  const brands = useLoad<{ id: number; name: string; slug: string }[]>('/brands/')
  const colors = ['Qora', 'Oq', 'Bej', 'Kulrang', "Ko'k", 'Yashil', 'Burgundy', 'Qum', 'Pushti']
  const up = (k: string, v: string) => setF(o => { const n = { ...o }; if (!v || o[k] === v) delete n[k]; else n[k] = v; return n })
  const apply = () => { const n = new URLSearchParams(); Object.entries(f).forEach(([k, v]) => v && n.set(k, v)); onApply(n) }
  return <Sheet onClose={onClose}>
    <div className="row between"><h2>{t('filters')}</h2><button onClick={onClose}><I.x /></button></div>
    <div style={{ height: 14 }} />
    <b>{t('price')}</b>
    <div className="row" style={{ margin: '8px 0 16px' }}>
      <input className="input" inputMode="numeric" placeholder={t('from')} value={f.min_price || ''} onChange={e => setF({ ...f, min_price: e.target.value.replace(/\D/g, '') })} />
      <input className="input" inputMode="numeric" placeholder={t('to')} value={f.max_price || ''} onChange={e => setF({ ...f, max_price: e.target.value.replace(/\D/g, '') })} /></div>
    <b>{t('color')}</b><div className="chips" style={{ flexWrap: 'wrap', margin: '8px 0 16px', overflow: 'visible' }}>{colors.map(c => <button key={c} className={'chip line' + (f.color === c ? ' on' : '')} onClick={() => up('color', c)}>{c}</button>)}</div>
    <b>{t('size')}</b><div className="chips" style={{ flexWrap: 'wrap', margin: '8px 0 16px', overflow: 'visible' }}>{SIZES.map(c => <button key={c} className={'chip line' + (f.size === c ? ' on' : '')} onClick={() => up('size', c)}>{c}</button>)}</div>
    {!!brands.data?.length && <><b>Brend</b><div className="chips" style={{ flexWrap: 'wrap', margin: '8px 0 16px', overflow: 'visible' }}>{brands.data.map(b => <button key={b.id} className={'chip line' + (f.brand === b.slug ? ' on' : '')} onClick={() => up('brand', b.slug)}>{b.name}</button>)}</div></>}
    <label className="row" style={{ margin: '4px 0 18px' }}><input type="checkbox" checked={f.in_stock === 'true'} onChange={e => up('in_stock', e.target.checked ? 'true' : '')} /> {t('in_stock_only')}</label>
    <div className="row"><button className="btn ghost" onClick={() => setF({ gender: f.gender, sort: f.sort, q: f.q })}>{t('reset')}</button><button className="btn" onClick={apply}>{t('apply')}</button></div>
  </Sheet>
}

export function ProductPage() {
  const { id } = useParams(), { t, toggleWish, wishlist, setCart, toast } = useApp(), nav = useNavigate()
  const { data: p, err, loading, reload } = useLoad<Product>(`/products/${id}/`, [id])
  const rel = useLoad<Product[]>(`/products/${id}/related/`, [id])
  const [color, setColor] = useState(''), [size, setSize] = useState(''), [busy, setBusy] = useState(false), [shake, setShake] = useState(false)
  const colors = useMemo(() => [...new Map((p?.variants || []).map(v => [v.color, v.color_hex])).entries()], [p])
  useEffect(() => { if (p && !color && colors.length === 1) setColor(colors[0][0]) }, [p, colors, color])
  if (err) return <div className="page narrow"><ErrorState onRetry={reload} /></div>
  if (loading || !p) return <div className="page narrow"><Skel h={420} /><div style={{ height: 12 }} /><Skel h={24} w="60%" /></div>
  const variants = p.variants || []
  const sel = variants.find(v => v.color === color && v.size === size)
  const sizes = [...new Set(variants.map(v => v.size))]
  const sizeAvail = (s: string) => variants.some(v => v.size === s && (!color || v.color === color) && v.available > 0)
  const gallery = p.images || []
  const add = async () => {
    if (!sel) { setShake(true); setTimeout(() => setShake(false), 400); toast(t('choose_variant'), 'err'); return }
    setBusy(true)
    try { setCart(await api('/cart/items/', { method: 'POST', body: { variant: sel.id, quantity: 1 } })); toast(t('added')); (window as any).Telegram?.WebApp?.HapticFeedback?.notificationOccurred?.('success') }
    catch (e) { toast(e instanceof ApiError ? e.message : 'Xatolik', 'err') } finally { setBusy(false) }
  }
  return <>
    <div className="page narrow pdp" style={{ paddingTop: 'calc(var(--sat) + 8px)' }}>
      <button className="back" onClick={() => nav(-1)}><I.back size={18} /> {t('catalog')}</button>
      <div className="gallery">{gallery.length ? gallery.map(g => <div className="ph" key={g.id}><img src={img(g.url)} alt={p.name} /></div>) : <div className="ph" />}</div>
      <div className="row between" style={{ marginTop: 16 }}>
        <div><div className="brand muted small" style={{ textTransform: 'uppercase', letterSpacing: 1 }}>{p.brand_name} · {p.sku}</div><h1 style={{ margin: '4px 0' }}>{p.name}</h1></div>
        <button className="iconbtn" onClick={() => toggleWish(p.id)} style={{ color: wishlist.has(p.id) ? 'var(--danger)' : undefined }}><I.heart fill={wishlist.has(p.id)} /></button>
      </div>
      <div style={{ fontSize: 22 }}><span className="price">{money(sel?.price ?? p.base_price)}</span>{p.old_price && num(p.old_price) > num(p.base_price) && <><span className="old">{money(p.old_price)}</span> <span className="pill bad">-{p.discount_percent}%</span></>}</div>
      <div className="small" style={{ margin: '16px 0 0' }}><b>{t('color')}</b> <span className="muted">{color}</span></div>
      <div className="opts">{colors.map(([c, hex]) => <button key={c} aria-label={c} className={'sw' + (color === c ? ' on' : '')} style={{ background: hex || '#ccc' }} onClick={() => { setColor(c); setSize('') }} />)}</div>
      <div className="small"><b>{t('size')}</b> {sel && sel.available <= 3 && <span style={{ color: 'var(--danger)' }}> · {sel.available} {t('left')}</span>}</div>
      <div className="opts" style={shake ? { animation: 'fi .3s' } : undefined}>{sizes.map(s => <button key={s} disabled={!sizeAvail(s)} className={'sz' + (size === s ? ' on' : '') + (!sizeAvail(s) ? ' off' : '')} onClick={() => setSize(s)}>{s}</button>)}</div>
      {p.description && <details className="acc" open><summary>{t('description')}</summary><div>{p.description}</div></details>}
      {p.material && <details className="acc"><summary>{t('material')}</summary><div>{p.material}</div></details>}
      {p.care && <details className="acc"><summary>{t('care')}</summary><div>{p.care}</div></details>}
      {p.size_chart && <details className="acc"><summary>{t('size_chart')}</summary><div>{p.size_chart}</div></details>}
      {!!rel.data?.length && <div className="section"><div className="head"><h2>{t('similar')}</h2></div><div className="hscroll">{rel.data.map(r => <ProductCard key={r.id} p={r} />)}</div></div>}
      <div style={{ height: 80 }} />
    </div>
    <div className="sticky-cta" style={{ bottom: 'calc(var(--nav) + var(--sab))' }}>
      <button className="btn" disabled={busy || (!!sel && sel.available < 1)} onClick={add}>{sel && sel.available < 1 ? t('out_of_stock') : <><I.bag size={19} /> {t('add_to_cart')}</>}</button>
    </div></>
}
