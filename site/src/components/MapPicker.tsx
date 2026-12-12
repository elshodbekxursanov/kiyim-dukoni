import React, { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { Crosshair } from 'lucide-react'
import { t } from '../i18n'

export interface Point { lat: number; lng: number }

const CITIES: Record<string, [number, number]> = {
  Toshkent: [41.3111, 69.2797], Samarqand: [39.6542, 66.9597], Buxoro: [39.7747, 64.4286],
  "Farg'ona": [40.3842, 71.7843], Andijon: [40.7821, 72.3442], Namangan: [40.9983, 71.6726], Xorazm: [41.3775, 60.3619],
}
const ICON = L.divIcon({
  className: '', iconSize: [28, 38], iconAnchor: [14, 38],
  html: '<svg width="28" height="38" viewBox="0 0 28 38"><path d="M14 0C6.3 0 0 6.2 0 13.8 0 24 14 38 14 38s14-14 14-24.2C28 6.2 21.7 0 14 0z" fill="#a8873f"/><circle cx="14" cy="14" r="5.5" fill="#fff"/></svg>',
})

/** Map to pin the exact delivery spot. Click the map, drag the pin, or use "my location". */
export const MapPicker: React.FC<{ city: string; value: Point | null; onChange: (p: Point) => void }> = ({ city, value, onChange }) => {
  const el = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const pin = useRef<L.Marker | null>(null)
  const cb = useRef(onChange); cb.current = onChange

  const put = (p: Point, pan = true) => {
    if (!map.current) return
    if (!pin.current) {
      pin.current = L.marker([p.lat, p.lng], { icon: ICON, draggable: true }).addTo(map.current)
      pin.current.on('dragend', () => { const q = pin.current!.getLatLng(); cb.current({ lat: q.lat, lng: q.lng }) })
    } else pin.current.setLatLng([p.lat, p.lng])
    if (pan) map.current.setView([p.lat, p.lng], Math.max(map.current.getZoom(), 16))
  }

  useEffect(() => {
    const m = L.map(el.current!, { scrollWheelZoom: false }).setView(CITIES[city] || CITIES.Toshkent, 12)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(m)
    m.on('click', (e: L.LeafletMouseEvent) => { const p = { lat: e.latlng.lat, lng: e.latlng.lng }; put(p, false); cb.current(p) })
    map.current = m
    if (value) put(value)
    return () => { m.remove(); map.current = null; pin.current = null }
  }, []) // eslint-disable-line

  useEffect(() => { if (!value && CITIES[city]) map.current?.setView(CITIES[city], 12) }, [city]) // eslint-disable-line

  const locate = () => navigator.geolocation?.getCurrentPosition(
    pos => { const p = { lat: pos.coords.latitude, lng: pos.coords.longitude }; put(p); cb.current(p) },
    () => alert(t('Joylashuvni aniqlab bo\'lmadi. Xaritadan qo\'lda belgilang.')), { enableHighAccuracy: true, timeout: 10000 })

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm text-gray-500">{t('Xaritada aniq joyni belgilang')}</span>
        <button type="button" onClick={locate} className="text-sm text-brand-600 font-medium flex items-center gap-1"><Crosshair className="w-4 h-4" />{t('Mening joylashuvim')}</button>
      </div>
      <div ref={el} className="w-full h-72 rounded-xl overflow-hidden border border-gray-200 z-0" />
      <p className={'text-xs mt-1 ' + (value ? 'text-green-600' : 'text-gray-400')}>{value ? t('Joy belgilandi') : t('Xaritani bosing yoki markerni suring')}</p>
    </div>
  )
}
