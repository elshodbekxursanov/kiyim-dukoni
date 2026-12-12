import { ev, t } from './i18n'
import { useEffect, useState } from 'react'
import { api, money } from './api'
import { useToast, errMsg } from './ui'

export default function Dashboard() {
  const [d, setD] = useState<any>(null), [days, setDays] = useState(30), toast = useToast()
  useEffect(() => { api('/admin/analytics/?days=' + days).then(setD).catch(e => toast(errMsg(e), true)) }, [days]) // eslint-disable-line
  if (!d) return <div className="empty">{t('Yuklanmoqda…')}</div>
  const max = Math.max(1, ...d.by_day.map((r: any) => Number(r.revenue)))
  const S = ({ l, v }: { l: string; v: any }) => <div className="card stat"><div className="l">{l}</div><div className="v">{v}</div></div>
  return <>
    <div className="row between"><h1>{t('Dashboard')}</h1><div className="tabs">{[7, 30, 90].map(n => <button key={n} className={'tab' + (days === n ? ' on' : '')} onClick={() => setDays(n)}>{n} {t('kun')}</button>)}</div></div>
    <div className="stats">
      <S l={t('Bugungi buyurtmalar')} v={d.orders_today} /><S l={t('Bugungi savdo')} v={money(d.revenue_today)} />
      <S l={`${t('Savdo')} (${days} ${t('kun')})`} v={money(d.revenue)} /><S l={t('Buyurtmalar')} v={d.orders_total} />
      <S l={t('O\'rtacha chek')} v={money(Math.round(d.avg_order_value))} /><S l={t('To\'lov kutilmoqda')} v={d.pending_payment} />
      <S l={t('Bekor / qaytarilgan')} v={`${d.cancelled} / ${d.returned}`} /><S l={t('Yangi mijozlar')} v={d.customers_new} />
    </div>
    <div className="grid2">
      <div className="card"><h2>{t('Savdo dinamikasi')}</h2>
        {d.by_day.length ? <div className="bars">{d.by_day.map((r: any) => <div key={r.date} style={{ height: Math.max(3, Number(r.revenue) / max * 100) + '%' }} data-t={`${r.date}: ${money(r.revenue)} (${r.orders})`} />)}</div> : <div className="empty">{t('Ma\'lumot yo\'q')}</div>}</div>
      <div className="card"><h2>{t('Holatlar')}</h2>{Object.entries(d.status_counts).map(([k, v]) => <div key={k} className="row between" style={{ padding: '5px 0' }}><span>{ev(k)}</span><b>{v as number}</b></div>)}</div>
    </div>
    <div className="grid2" style={{ marginTop: 14 }}>
      <div className="card"><h2>{t('Top mahsulotlar')}</h2><table><tbody>{d.top_products.map((p: any) => <tr key={p.product_snapshot}><td>{p.product_snapshot}</td><td>{p.qty} {t('dona')}</td><td>{money(p.revenue)}</td></tr>)}</tbody></table>{!d.top_products.length && <div className="empty">—</div>}</div>
      <div className="card"><h2>{t('Kam qoldi')}</h2>{d.low_stock.map((l: any, i: number) => <div key={i} className="row between sm" style={{ padding: '5px 0' }}><span>{l.product} · {l.color}/{l.size}</span><span className="pill bad">{l.available} · {l.warehouse}</span></div>)}{!d.low_stock.length && <div className="empty">—</div>}</div>
    </div></>
}
