import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { api, can, img, money, Me, Page } from './api'
import { ev, getLang, t } from './i18n'
import { Field, Pager, Pill, errMsg, fieldMsg, useToast } from './ui'

const LANGS = ['uz', 'ru', 'en'] as const
type L = typeof LANGS[number]
const nameKey = (l: L) => (l === 'uz' ? 'name' : 'name_' + l)
const descKey = (l: L) => (l === 'uz' ? 'description' : 'description_' + l)
const matKey = (l: L) => (l === 'uz' ? 'material' : 'material_' + l)
const careKey = (l: L) => (l === 'uz' ? 'care' : 'care_' + l)

const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const SIZE_PRESETS = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '38', '39', '40', '41', '42', '43', '44', '45']

const blank = {
  name: '', name_ru: '', name_en: '', description: '', description_ru: '', description_en: '',
  slug: '', sku: '', base_price: '', old_price: '', status: 'active', gender_group: 'unisex', season: '',
  material: '', material_ru: '', material_en: '', care: '', care_ru: '', care_en: '', size_chart: '', tags: '', category: '', brand: '',
  is_new: false, is_bestseller: false, is_featured: false, variants: [] as any[], images: [] as any[],
}

/* ───────────────────────────── list ───────────────────────────── */
export default function Products({ me }: { me: Me }) {
  const nav = useNavigate(), toast = useToast(), w = can(me, 'catalog', true)
  const [data, setData] = useState<Page<any> | null>(null)
  const [offset, setOffset] = useState(0), [q, setQ] = useState(''), [status, setStatus] = useState('')
  const load = useCallback(() => {
    api(`/admin/products/?q=${encodeURIComponent(q)}&status=${status}&limit=20&offset=${offset}`).then(setData).catch(e => toast(errMsg(e), true))
  }, [q, status, offset]) // eslint-disable-line
  useEffect(load, [load])

  return <>
    <div className="row between">
      <h1>{t('Mahsulotlar')}</h1>
      {w && <button className="btn" onClick={() => nav('/products/new')}>{t('+ Yangi mahsulot')}</button>}
    </div>
    <div className="row" style={{ marginBottom: 14 }}>
      <input className="input" style={{ width: 260 }} placeholder={t('Nom yoki SKU')} value={q} onChange={e => { setOffset(0); setQ(e.target.value) }} />
      <select className="input" style={{ width: 160 }} value={status} onChange={e => { setOffset(0); setStatus(e.target.value) }}>
        <option value="">{t('Barchasi')}</option>
        <option value="active">{ev('active')}</option><option value="draft">{ev('draft')}</option><option value="archived">{ev('archived')}</option>
      </select>
    </div>
    <div className="card" style={{ padding: 6 }}>
      <table>
        <thead><tr><th></th><th>{t('Nomi')}</th><th>SKU</th><th>{t('Kategoriya')}</th><th>{t('Narx')}</th><th>{t('Zaxira')}</th><th>{t('Holat')}</th></tr></thead>
        <tbody>
          {data?.results.map(p => (
            <tr key={p.id} className="click" onClick={() => nav('/products/' + p.id)}>
              <td><img className="thumb" src={img(p.images[0]?.url)} alt="" /></td>
              <td><b>{p.name}</b><div className="mut sm">{p.brand_name}</div></td>
              <td>{p.sku}</td>
              <td>{p.category_names?.[getLang()] || p.category_name} <span className="mut sm">{ev(p.gender_group)}</span></td>
              <td>{money(p.base_price)}</td>
              <td>{p.variants.reduce((s: number, v: any) => s + (v.stock || 0), 0)}</td>
              <td><Pill s={p.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
      {data && !data.results.length && <div className="empty">{t('Mahsulot yo\'q')}</div>}
    </div>
    {data && <Pager count={data.count} offset={offset} limit={20} onChange={setOffset} />}
  </>
}

/* ──────────────────────────── editor page ──────────────────────────── */
export function ProductEditor({ me }: { me: Me }) {
  const { id } = useParams(), nav = useNavigate(), toast = useToast(), w = can(me, 'catalog', true)
  const isNew = id === 'new'
  const [p, setP] = useState<any | null>(isNew ? { ...blank } : null)
  const [cats, setCats] = useState<any[]>([]), [brands, setBrands] = useState<any[]>([])
  const [errs, setErrs] = useState<Record<string, any>>({}), [busy, setBusy] = useState(false)
  const [lang, setLang] = useState<L>('uz')
  // variant generator state
  const [colors, setColors] = useState<{ name: string; hex: string }[]>([])
  const [newColor, setNewColor] = useState({ name: '', hex: '#222222' })
  const [sizes, setSizes] = useState<string[]>([])
  const [customSize, setCustomSize] = useState('')
  const [genStock, setGenStock] = useState('0')

  useEffect(() => {
    api('/admin/categories/').then(c => setCats(c.flatMap((r: any) => [r, ...r.children])))
    api('/admin/brands/').then(setBrands)
    if (!isNew) api(`/admin/products/${id}/`).then(d => setP({ ...d, old_price: d.old_price ?? '', brand: d.brand ?? '' })).catch(e => toast(errMsg(e), true))
  }, [id]) // eslint-disable-line

  const set = (k: string, v: any) => setP((o: any) => ({ ...o, [k]: v }))
  const E = (k: string) => (errs[k] ? fieldMsg(errs[k]) : undefined)
  const filled = (l: L) => !!(p?.[nameKey(l)] || '').trim()

  const upload = async (files: FileList | null) => {
    if (!files) return
    for (const f of Array.from(files)) {
      const form = new FormData(); form.append('file', f)
      try { const r = await api('/admin/upload/', { method: 'POST', form }); setP((o: any) => ({ ...o, images: [...o.images, { url: r.url, alt: o.name, is_primary: !o.images.length }] })) }
      catch (e) { toast(errMsg(e), true) }
    }
  }
  const setV = (i: number, k: string, v: any) => set('variants', p.variants.map((x: any, j: number) => (j === i ? { ...x, [k]: v } : x)))

  const generate = () => {
    if (!p.sku) return toast(t('Avval SKU kiriting'), true)
    if (!colors.length || !sizes.length) return toast(t('Rang va o\'lchamni tanlang'), true)
    const have = new Set(p.variants.map((v: any) => `${v.color}|${v.size}`))
    const add: any[] = []
    colors.forEach(c => sizes.forEach(s => {
      if (have.has(`${c.name}|${s}`)) return
      add.push({ sku: `${p.sku}-${slugify(c.name).slice(0, 4).toUpperCase() || 'X'}-${s}`, color: c.name, color_hex: c.hex, size: s, price_override: '', is_active: true, initial_stock: Number(genStock) || 0 })
    }))
    set('variants', [...p.variants, ...add])
    toast(`${add.length} ${t('ta variant qo\'shildi')}`)
  }

  const save = async () => {
    setBusy(true); setErrs({})
    const body = {
      ...p, old_price: p.old_price === '' ? null : p.old_price, brand: p.brand === '' ? null : p.brand, slug: p.slug || slugify(p.name),
      category: p.category || null,
      variants: p.variants.map((v: any) => ({
        ...v, price_override: v.price_override === '' || v.price_override == null ? null : v.price_override,
        stock: undefined, price: undefined, initial_stock: v.id ? undefined : Number(v.initial_stock) || 0,
      })),
      images: p.images.map((i: any, n: number) => ({ url: i.url, alt: i.alt || '', sort_order: n, is_primary: n === 0 })),
    }
    try {
      isNew ? await api('/admin/products/', { method: 'POST', body }) : await api(`/admin/products/${id}/`, { method: 'PUT', body })
      toast(t('Saqlandi')); nav('/products')
    } catch (e: any) { setErrs(e.fields || {}); toast(errMsg(e), true) } finally { setBusy(false) }
  }

  const sizeOptions = useMemo(() => [...new Set([...SIZE_PRESETS, ...sizes])], [sizes])
  if (!p) return null

  return <>
    <div className="stickybar">
      <div className="row" style={{ gap: 12 }}>
        <button className="btn ghost sm" onClick={() => nav('/products')}>← {t('Orqaga')}</button>
        <h1 style={{ margin: 0 }}>{isNew ? t('Yangi mahsulot') : (p.name || t('Mahsulot'))}</h1>
      </div>
      {w && <div className="row">
        {!isNew && <button className="btn danger" onClick={async () => { if (confirm(t('Arxivlansinmi?'))) { await api(`/admin/products/${id}/`, { method: 'DELETE' }); nav('/products') } }}>{t('Arxivlash')}</button>}
        <button className="btn" disabled={busy} onClick={save}>{busy ? '…' : t('Saqlash')}</button>
      </div>}
    </div>

    <fieldset disabled={!w} style={{ border: 0, padding: 0, margin: 0 }}>
      <div className="grid2">
        <div>
          <section className="card sec">
            <h2>1. {t('Asosiy ma\'lumot')}</h2>
            <div className="langtabs">
              {LANGS.map(l => <button key={l} type="button" className={'tab' + (lang === l ? ' on' : '')} onClick={() => setLang(l)}>
                {l.toUpperCase()} {filled(l) ? '✓' : (l === 'uz' ? '*' : '')}
              </button>)}
            </div>
            <Field label={`${t('Nomi')} (${lang.toUpperCase()})`} error={lang === 'uz' ? E('name') : undefined}>
              <input className="input" value={p[nameKey(lang)] || ''} onChange={e => set(nameKey(lang), e.target.value)} />
            </Field>
            <Field label={`${t('Tavsif')} (${lang.toUpperCase()})`}>
              <textarea className="input" rows={5} value={p[descKey(lang)] || ''} onChange={e => set(descKey(lang), e.target.value)} />
            </Field>
            <p className="mut sm">{t('Tarjima bo\'sh qolsa, saytda o\'zbekcha matn ko\'rsatiladi.')}</p>
          </section>

          <section className="card sec">
            <h2>2. {t('Narx va identifikatsiya')}</h2>
            <div className="row">
              <div className="grow"><Field label="SKU *" error={E('sku')}><input className="input" value={p.sku} onChange={e => set('sku', e.target.value)} /></Field></div>
              <div className="grow"><Field label="Slug" error={E('slug')}><input className="input" placeholder={slugify(p.name)} value={p.slug} onChange={e => set('slug', e.target.value)} /></Field></div>
            </div>
            <div className="row">
              <div className="grow"><Field label={t('Narx (so\'m)') + ' *'} error={E('base_price')}><input className="input" inputMode="numeric" value={p.base_price} onChange={e => set('base_price', e.target.value.replace(/\D/g, ''))} /></Field></div>
              <div className="grow"><Field label={t('Eski narx')} error={E('old_price')}><input className="input" inputMode="numeric" value={p.old_price} onChange={e => set('old_price', e.target.value.replace(/\D/g, ''))} /></Field></div>
            </div>
          </section>

          <section className="card sec">
            <h2>3. {t('Tarkib va parvarish')}</h2>
            <div className="row">
              <div className="grow"><Field label={`${t('Tarkib')} (${lang.toUpperCase()})`}><input className="input" value={p[matKey(lang)] || ''} onChange={e => set(matKey(lang), e.target.value)} /></Field></div>
              <div className="grow"><Field label={`${t('Parvarish')} (${lang.toUpperCase()})`}><input className="input" value={p[careKey(lang)] || ''} onChange={e => set(careKey(lang), e.target.value)} /></Field></div>
            </div>
            <Field label={t('O\'lcham jadvali')}><textarea className="input" rows={3} value={p.size_chart} onChange={e => set('size_chart', e.target.value)} /></Field>
            <Field label={t('Teglar (vergul bilan)')}><input className="input" value={p.tags} onChange={e => set('tags', e.target.value)} /></Field>
          </section>
        </div>

        <div>
          <section className="card sec">
            <h2>4. {t('Tasniflash')}</h2>
            <Field label={t('Kategoriya') + ' *'} error={E('category')}>
              <select className="input" value={p.category} onChange={e => set('category', Number(e.target.value))}>
                <option value="">—</option>
                {cats.map((c: any) => <option key={c.id} value={c.id}>{c.parent ? '— ' : ''}{c['name_' + getLang()] || c.name_uz}</option>)}
              </select>
            </Field>
            <Field label={t('Brend')}>
              <select className="input" value={p.brand} onChange={e => set('brand', e.target.value ? Number(e.target.value) : '')}>
                <option value="">—</option>{brands.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </Field>
            <div className="row">
              <div className="grow"><Field label={t('Jins')}>
                <select className="input" value={p.gender_group} onChange={e => set('gender_group', e.target.value)}>
                  <option value="men">{t('Erkaklar')}</option><option value="women">{t('Ayollar')}</option><option value="unisex">{ev('unisex')}</option>
                </select></Field></div>
              <div className="grow"><Field label={t('Holat')}>
                <select className="input" value={p.status} onChange={e => set('status', e.target.value)}>
                  <option value="active">{ev('active')}</option><option value="draft">{ev('draft')}</option><option value="archived">{ev('archived')}</option>
                </select></Field></div>
            </div>
            <Field label={t('Mavsum')}><input className="input" value={p.season} onChange={e => set('season', e.target.value)} /></Field>
            <div className="row wrap">
              {([['is_new', 'Yangi'], ['is_bestseller', 'Bestseller'], ['is_featured', 'Tanlangan']] as const).map(([k, l]) =>
                <label key={k} className="row sm"><input type="checkbox" checked={p[k]} onChange={e => set(k, e.target.checked)} />{t(l)}</label>)}
            </div>
          </section>

          <section className="card sec">
            <div className="row between"><h2>5. {t('Rasmlar')}</h2><label className="btn sm">{t('+ Rasm yuklash')}<input type="file" accept="image/*" multiple hidden onChange={e => upload(e.target.files)} /></label></div>
            {!p.images.length && <p className="mut sm">{t('Hali rasm yo\'q')}</p>}
            <div className="row wrap">
              {p.images.map((im: any, i: number) => (
                <div key={i} style={{ textAlign: 'center' }}>
                  <img className="thumb" style={{ width: 84, height: 108 }} src={img(im.url)} alt="" />
                  <div className="row" style={{ justifyContent: 'center' }}>
                    <button type="button" className="btn ghost sm" disabled={i === 0} onClick={() => { const a = [...p.images]; [a[i - 1], a[i]] = [a[i], a[i - 1]]; set('images', a) }}>←</button>
                    <button type="button" className="btn danger sm" onClick={() => set('images', p.images.filter((_: any, j: number) => j !== i))}>✕</button>
                  </div>
                  {i === 0 && <span className="pill ok">{t('asosiy')}</span>}
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      <section className="card sec" style={{ marginTop: 14 }}>
        <h2>6. {t('Variantlar (rang × o\'lcham)')}</h2>
        {E('variants') && <div className="err">{E('variants')}</div>}
        <div className="gen">
          <div>
            <b className="sm">{t('Ranglar')}</b>
            <div className="chips">{colors.map((c, i) => <span key={i} className="chip"><i style={{ background: c.hex }} />{c.name}<button type="button" onClick={() => setColors(colors.filter((_, j) => j !== i))}>×</button></span>)}</div>
            <div className="row">
              <input className="input" style={{ width: 140 }} placeholder={t('Rang nomi')} value={newColor.name} onChange={e => setNewColor({ ...newColor, name: e.target.value })} />
              <input type="color" value={newColor.hex} onChange={e => setNewColor({ ...newColor, hex: e.target.value })} />
              <button type="button" className="btn sm" onClick={() => { if (newColor.name.trim()) { setColors([...colors, { name: newColor.name.trim(), hex: newColor.hex }]); setNewColor({ name: '', hex: '#222222' }) } }}>+</button>
            </div>
          </div>
          <div>
            <b className="sm">{t('O\'lchamlar')}</b>
            <div className="chips">{sizeOptions.map(s => <button type="button" key={s} className={'chip pick' + (sizes.includes(s) ? ' on' : '')} onClick={() => setSizes(sizes.includes(s) ? sizes.filter(x => x !== s) : [...sizes, s])}>{s}</button>)}</div>
            <div className="row">
              <input className="input" style={{ width: 90 }} placeholder="3XL" value={customSize} onChange={e => setCustomSize(e.target.value)} />
              <button type="button" className="btn sm" onClick={() => { const s = customSize.trim(); if (s) { setSizes([...new Set([...sizes, s])]); setCustomSize('') } }}>+</button>
            </div>
          </div>
          <div>
            <b className="sm">{t('Har biriga zaxira')}</b>
            <input className="input" style={{ width: 90, marginTop: 6 }} inputMode="numeric" value={genStock} onChange={e => setGenStock(e.target.value.replace(/\D/g, ''))} />
            <div style={{ marginTop: 10 }}><button type="button" className="btn gold" onClick={generate}>{t('Variantlarni yaratish')}</button></div>
          </div>
        </div>

        {!!p.variants.length && <table style={{ marginTop: 14 }}>
          <thead><tr><th>SKU</th><th>{t('Rang')}</th><th></th><th>{t('O\'lcham')}</th><th>{t('Narx (ixt.)')}</th><th>{t('Zaxira')}</th><th></th></tr></thead>
          <tbody>
            {p.variants.map((v: any, i: number) => (
              <tr key={i} style={{ opacity: v.is_active ? 1 : .45 }}>
                <td><input className="input" value={v.sku} onChange={e => setV(i, 'sku', e.target.value)} /></td>
                <td><input className="input" value={v.color} onChange={e => setV(i, 'color', e.target.value)} /></td>
                <td><input type="color" value={v.color_hex || '#cccccc'} onChange={e => setV(i, 'color_hex', e.target.value)} /></td>
                <td><input className="input" style={{ width: 70 }} value={v.size} onChange={e => setV(i, 'size', e.target.value)} /></td>
                <td><input className="input" style={{ width: 100 }} value={v.price_override ?? ''} onChange={e => setV(i, 'price_override', e.target.value.replace(/\D/g, ''))} /></td>
                <td>{v.id ? <span title={t('Ombor bo\'limida o\'zgartiriladi')}>{v.stock ?? 0}</span>
                  : <input className="input" style={{ width: 70 }} inputMode="numeric" value={v.initial_stock ?? 0} onChange={e => setV(i, 'initial_stock', e.target.value.replace(/\D/g, ''))} />}</td>
                <td><button type="button" className="btn danger sm" onClick={() => set('variants', p.variants.filter((_: any, j: number) => j !== i))}>✕</button></td>
              </tr>
            ))}
          </tbody>
        </table>}
        <p className="mut sm" style={{ marginTop: 8 }}>{t('Mavjud variantlar zaxirasi "Ombor" bo\'limida o\'zgartiriladi. Olib tashlangan variant buyurtma tarixi uchun faqat nofaol bo\'ladi.')}</p>
      </section>
    </fieldset>
  </>
}
