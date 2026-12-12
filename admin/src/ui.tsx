import { ReactNode, createContext, useContext, useState, useCallback } from 'react'
import { ApiError } from './api'

const T = createContext<(m: string, err?: boolean) => void>(() => {})
export const useToast = () => useContext(T)
export function ToastProvider({ children }: { children: ReactNode }) {
  const [t, setT] = useState<{ m: string; e: boolean } | null>(null)
  const show = useCallback((m: string, e = false) => { setT({ m, e }); setTimeout(() => setT(null), 2600) }, [])
  return <T.Provider value={show}>{children}{t && <div className={'toast' + (t.e ? ' err' : '')}>{t.m}</div>}</T.Provider>
}
export const errMsg = (e: unknown) => e instanceof ApiError ? e.message + (Object.keys(e.fields || {}).length ? ' — ' + Object.entries(e.fields).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join('; ') : '') : 'Error'

export function Drawer({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return <><div className="drawer-bg" onClick={onClose} /><div className="drawer"><div className="row between" style={{ marginBottom: 14 }}><h1 style={{ margin: 0 }}>{title}</h1><button className="btn ghost sm" onClick={onClose}>✕</button></div>{children}</div></>
}
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return <><div className="drawer-bg" style={{ zIndex: 60 }} onClick={onClose} /><div className="modal"><h2>{title}</h2>{children}</div></>
}
export const Field = ({ label, children, error }: { label: string; children: ReactNode; error?: string }) => <label className="field"><span>{label}</span>{children}{error && <div className="err">{error}</div>}</label>
export const Pill = ({ s }: { s: string }) => <span className={'pill ' + (['PAID', 'COMPLETED', 'DELIVERED', 'active', 'true'].includes(s) ? 'ok' : ['CANCELLED', 'FAILED', 'RETURNED', 'archived'].includes(s) ? 'bad' : ['NEW', 'PENDING', 'draft'].includes(s) ? '' : 'info')}>{s}</span>
export function Pager({ count, offset, limit, onChange }: { count: number; offset: number; limit: number; onChange: (o: number) => void }) {
  return <div className="row between" style={{ marginTop: 12 }}><span className="mut sm">{count ? offset + 1 : 0}–{Math.min(offset + limit, count)} / {count}</span>
    <div className="row"><button className="btn ghost sm" disabled={offset <= 0} onClick={() => onChange(Math.max(0, offset - limit))}>←</button><button className="btn ghost sm" disabled={offset + limit >= count} onClick={() => onChange(offset + limit)}>→</button></div></div>
}
