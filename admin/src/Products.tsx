import { useCallback, useEffect, useState } from 'react'
import { api, can, img, money, Me, Page } from './api'
import { Drawer, Field, Pager, Pill, errMsg, useToast } from './ui'

const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const blank = { name: '', slug: '', sku: '', description: '', base_price: '', old_price: '', status: 'active', gender_group: 'unisex', season: '', material: '', care: '', size_chart: '', tags: '', category: '', brand: '', is_new: false, is_bestseller: false, is_featured: false, variants: [] as any[], images: [] as any[] }

export default function Products({ me }: { me: Me }) {
  const [data, setData] = useState<Page<any> | null>(null), [offset, setOffset] = useState(0), [q, setQ] = useState(''), [status, setStatus] = useState(''), [edit, setEdit] = useState<any>(null)
  const [cats, setCats] = useState<any[]>([]), [brands, setBrands] = useState<any[]>([]), toast = useToast(), w = can(me, 'catalog', true)
  const load = useCallback(() => { api(`/admin/products/?q=${encodeURIComponent(q)}&status=${status}&limit=20&offset=${offset}`).then(setData).catch(e => toast(errMsg(e), true)) }, [q, status, offset]) // eslint-disable-line
  useEffect(load, [load])
  useEffect(() => { api('/admin/categories/').then(c => setCats(c.flatMap((r: any) => [r, ...r.children]))); api('/admin/brands/').then(setBrands) }, [])
  return <>
    <div className="row between"><h1>Mahsulotlar</h1>{w && <button className="btn" onClick={() => setEdit({ ...blank, category: cats.find(c => c.parent)?.id || '' })}>+ Yangi mahsulot</button>}</div>
    <div className="row" style={{ marginBottom: 14 }}><input className="input" style={{ width: 260 }} placeholder="Nom yoki SKU" value={q} onChange={e => { setOffset(0); setQ(e.target.value) }} />
      <select className="input" style={{ width: 150 }} value={status} onChange={e => { setOffset(0); setStatus(e.target.value) }}><option value="">Barchasi</option><option>active</option><option>draft</option><option>archived</option></select></div>
    <div className="card" style={{ padding: 6 }}><table><thead><tr><th></th><th>Nomi</th><th>SKU</th><th>Kategoriya</th><th>Narx</th><th>Zaxira</th><th>Holat</th></tr></thead><tbody>
      {data?.results.map(p => <tr key={p.id} className="click" onClick={() => api(`/admin/products/${p.id}/`).then(setEdit)}><td><img className="thumb" src={img(p.images[0]?.url)} alt="" /></td><td><b>{p.name}</b><div className="mut sm">{p.brand_name}</div></td><td>{p.sku}</td><td>{p.category_name} <span className="mut sm">{p.gender_group}</span></td><td>{money(p.base_price)}</td><td>{p.variants.reduce((a: number, v: any) => a + v.stock, 0)} <span className="mut sm">({p.variants.length} var.)</span></td><td><Pill s={p.status} /></td></tr>)}
    </tbody></table>{data && !data.results.length && <div className="empty">Mahsulot yo'q</div>}</div>
    {data && <Pager count={data.count} offset={offset} limit={20} onChange={setOffset} />}
    {edit && <ProductForm init={edit} cats={cats} brands={brands} w={w} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load() }} />}</>
}

function ProductForm({ init, cats, brands, w, onClose, onSaved }: any) {
  const [p, setP] = useState<any>(() => ({ ...init, old_price: init.old_price ?? '', brand: init.brand ?? '' })), [errs, setErrs] = useState<Record<string, any>>({}), [busy, setBusy] = useState(false), toast = useToast()
  const set = (k: string, v: any) => setP((o: any) => ({ ...o, [k]: v }))
  const setV = (i: number, k: string, v: any) => set('variants', p.variants.map((x: any, j: number) => j === i ? { ...x, [k]: v } : x))
  const upload = async (files: FileList | null) => {
    if (!files) return
    for (const f of Array.from(files)) { const form = new FormData(); form.append('file', f)
      try { const r = await api('/admin/upload/', { method: 'POST', form }); setP((o: any) => ({ ...o, images: [...o.images, { url: r.url, alt: o.name, is_primary: !o.images.length }] })) } catch (e) { toast(errMsg(e), true) } }
  }
  const save = async () => {
    setBusy(true); setErrs({})
    const body = { ...p, old_price: p.old_price === '' ? null : p.old_price, brand: p.brand === '' ? null : p.brand, slug: p.slug || slugify(p.name),
      variants: p.variants.map((v: any) => ({ ...v, price_override: v.price_override === '' ? null : v.price_override, stock: undefined, price: undefined })),
      images: p.images.map((i: any, n: number) => ({ url: i.url, alt: i.alt || '', sort_order: n, is_primary: n === 0 })) }
    try { p.id ? await api(`/admin/products/${p.id}/`, { method: 'PUT', body }) : await api('/admin/products/', { method: 'POST', body }); toast('Saqlandi'); onSaved() }
    catch (e: any) { setErrs(e.fields || {}); toast(errMsg(e), true) } finally { setBusy(false) }
  }
  const E = (k: string) => errs[k] ? String(errs[k]) : undefined
  return <Drawer title={p.id ? p.name : 'Yangi mahsulot'} onClose={onClose}>
    <fieldset disabled={!w} style={{ border: 0, padding: 0, margin: 0 }}>
      <div className="card" style={{ marginBottom: 14 }}>
        <Field label="Nomi" error={E('name')}><input className="input" value={p.name} onChange={e => set('name', e.target.value)} /></Field>
        <div className="row"><div className="grow"><Field label="SKU" error={E('sku')}><input className="input" value={p.sku} onChange={e => set('sku', e.target.value)} /></Field></div><div className="grow"><Field label="Slug" error={E('slug')}><input className="input" placeholder={slugify(p.name)} value={p.slug} onChange={e => set('slug', e.target.value)} /></Field></div></div>
        <div className="row"><div className="grow"><Field label="Narx (so'm)" error={E('base_price')}><input className="input" inputMode="numeric" value={p.base_price} onChange={e => set('base_price', e.target.value.replace(/\D/g, ''))} /></Field></div><div className="grow"><Field label="Eski narx" error={E('old_price')}><input className="input" inputMode="numeric" value={p.old_price} onChange={e => set('old_price', e.target.value.replace(/\D/g, ''))} /></Field></div></div>
        <div className="row"><div className="grow"><Field label="Kategoriya" error={E('category')}><select className="input" value={p.category} onChange={e => set('category', Number(e.target.value))}><option value="">—</option>{cats.map((c: any) => <option key={c.id} value={c.id}>{c.parent ? '— ' : ''}{c.name_uz}</option>)}</select></Field></div>
          <div className="grow"><Field label="Brend"><select className="input" value={p.brand} onChange={e => set('brand', e.target.value ? Number(e.target.value) : '')}><option value="">—</option>{brands.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field></div></div>
        <div className="row"><div className="grow"><Field label="Jins"><select className="input" value={p.gender_group} onChange={e => set('gender_group', e.target.value)}><option>men</option><option>women</option><option>unisex</option></select></Field></div>
          <div className="grow"><Field label="Holat"><select className="input" value={p.status} onChange={e => set('status', e.target.value)}><option>active</option><option>draft</option><option>archived</option></select></Field></div>
          <div className="grow"><Field label="Mavsum"><input className="input" value={p.season} onChange={e => set('season', e.target.value)} /></Field></div></div>
        <div className="row wrap" style={{ marginBottom: 12 }}>{(['is_new', 'is_bestseller', 'is_featured'] as const).map(k => <label key={k} className="row sm"><input type="checkbox" checked={p[k]} onChange={e => set(k, e.target.checked)} />{k.replace('is_', '')}</label>)}</div>
        <Field label="Tavsif"><textarea className="input" value={p.description} onChange={e => set('description', e.target.value)} /></Field>
        <div className="row"><div className="grow"><Field label="Tarkib"><input className="input" value={p.material} onChange={e => set('material', e.target.value)} /></Field></div><div className="grow"><Field label="Parvarish"><input className="input" value={p.care} onChange={e => set('care', e.target.value)} /></Field></div></div>
        <Field label="O'lcham jadvali"><textarea className="input" value={p.size_chart} onChange={e => set('size_chart', e.target.value)} /></Field>
      </div>
      <div className="card" style={{ marginBottom: 14 }}><div className="row between"><h2>Rasmlar</h2><input type="file" accept="image/*" multiple onChange={e => upload(e.target.files)} /></div>
        <div className="row wrap">{p.images.map((im: any, i: number) => <div key={i} style={{ textAlign: 'center' }}><img className="thumb" style={{ width: 80, height: 100 }} src={img(im.url)} alt="" /><div className="row" style={{ justifyContent: 'center' }}>
          <button className="btn ghost sm" disabled={i === 0} onClick={() => { const a = [...p.images]; [a[i - 1], a[i]] = [a[i], a[i - 1]]; set('images', a) }}>←</button><button className="btn danger sm" onClick={() => set('images', p.images.filter((_: any, j: number) => j !== i))}>✕</button></div>{i === 0 && <span className="pill ok">asosiy</span>}</div>)}</div></div>
      <div className="card"><div className="row between"><h2>Variantlar (rang × o'lcham)</h2><button className="btn sm" onClick={() => set('variants', [...p.variants, { sku: `${p.sku}-`, color: '', color_hex: '#cccccc', size: '', price_override: '', is_active: true }])}>+ Variant</button></div>
        {E('variants') && <div className="err">{E('variants')}</div>}
        <table><thead><tr><th>SKU</th><th>Rang</th><th></th><th>O'lcham</th><th>Narx (ixt.)</th><th>Zaxira</th><th></th></tr></thead><tbody>{p.variants.map((v: any, i: number) => <tr key={i} style={{ opacity: v.is_active ? 1 : .45 }}>
          <td><input className="input" value={v.sku} onChange={e => setV(i, 'sku', e.target.value)} /></td><td><input className="input" value={v.color} onChange={e => setV(i, 'color', e.target.value)} /></td>
          <td><input type="color" value={v.color_hex || '#cccccc'} onChange={e => setV(i, 'color_hex', e.target.value)} /></td><td><input className="input" style={{ width: 70 }} value={v.size} onChange={e => setV(i, 'size', e.target.value)} /></td>
          <td><input className="input" style={{ width: 100 }} value={v.price_override ?? ''} onChange={e => setV(i, 'price_override', e.target.value.replace(/\D/g, ''))} /></td><td>{v.stock ?? '—'}</td>
          <td><button className="btn danger sm" onClick={() => set('variants', p.variants.filter((_: any, j: number) => j !== i))}>✕</button></td></tr>)}</tbody></table>
        <div className="mut sm" style={{ marginTop: 6 }}>Zaxira “Ombor” bo'limida kiritiladi. Olib tashlangan variant buyurtma tarixi uchun faqat o'chirilgan (inactive) bo'ladi.</div></div>
      {w && <div className="row" style={{ marginTop: 16 }}><button className="btn" disabled={busy} onClick={save}>{busy ? '…' : 'Saqlash'}</button>
        {p.id && <button className="btn danger" onClick={async () => { if (confirm('Arxivlansinmi?')) { await api(`/admin/products/${p.id}/`, { method: 'DELETE' }); onSaved() } }}>Arxivlash</button>}</div>}
    </fieldset></Drawer>
}
