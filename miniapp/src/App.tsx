import { useEffect } from 'react'
import { Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { tg } from './api'
import { Home, Catalog, ProductPage } from './pages1'
import { Wishlist, CartPage, Checkout } from './pages2'
import { Orders, OrderDetail, Profile } from './pages3'
import { useApp } from './store'
import { ErrorState, Nav, Skel } from './ui'

const ROOTS = ['/', '/catalog', '/wishlist', '/cart', '/profile']

export default function App() {
  const { ready, error, retry, toastMsg } = useApp()
  const loc = useLocation(), nav = useNavigate()
  useEffect(() => { window.scrollTo(0, 0) }, [loc.pathname])
  useEffect(() => { // Telegram BackButton only on inner pages
    const bb = tg?.BackButton; if (!bb) return
    const fn = () => nav(-1)
    if (ROOTS.includes(loc.pathname)) bb.hide(); else { bb.show(); bb.onClick(fn) }
    return () => bb.offClick(fn)
  }, [loc.pathname, nav])
  if (error) return <div className="app"><div className="page" style={{ paddingTop: 80 }}><ErrorState onRetry={retry} /></div></div>
  if (!ready) return <div className="app"><div className="page"><Skel h={40} w="50%" /><div style={{ height: 16 }} /><Skel h={190} /></div></div>
  return <div className="app">
    <Routes>
      <Route path="/" element={<Home />} /><Route path="/catalog" element={<Catalog />} /><Route path="/product/:id" element={<ProductPage />} />
      <Route path="/wishlist" element={<Wishlist />} /><Route path="/cart" element={<CartPage />} /><Route path="/checkout" element={<Checkout />} />
      <Route path="/orders" element={<Orders />} /><Route path="/orders/:id" element={<OrderDetail />} /><Route path="/profile" element={<Profile />} />
      <Route path="*" element={<Home />} />
    </Routes>
    <Nav />
    {toastMsg && <div className={'toast ' + (toastMsg.kind === 'err' ? 'err' : '')}>{toastMsg.m}</div>}
  </div>
}
