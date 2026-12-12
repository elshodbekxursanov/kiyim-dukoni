import { t } from './i18n'
import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { BackToTopButton, ScrollToTop } from './components/common';
import { CartSidebar, Footer, Navbar, SearchModal, WishlistSidebar } from './components/layout';
import { Loader, ToastContainer } from './components/ui';
import { fetchProducts } from './api';
import { CATEGORIES } from './data/categories';
import { AuthProvider } from './context/auth';
import { AuthPage, AccountPage } from './pages/AuthPages';
import { COLLECTIONS } from './data/collections';
import { setProducts } from './data/products';
import { CartProvider, ThemeProvider, UIProvider, WishlistProvider } from './context/index';
import { AboutPage } from './pages/AboutPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { InfoPage } from './pages/InfoPage';
import { ContactPage } from './pages/ContactPage';
import { HomePage } from './pages/HomePage';
import { NotFoundPage } from './pages/NotFoundPage';
import { ProductPage } from './pages/ProductPage';
import { ShopPage } from './pages/ShopPage';

export const App: React.FC = () => {
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  useEffect(() => {
    fetchProducts().then(items => {
      setProducts(items);
      CATEGORIES.forEach(c => { c.productCount = items.filter(p => p.category === c.slug).length; });
      const sets = [
        { slug: 'new', name: t('Yangi kelganlar'), season: '2026', description: t('Eng so\'nggi kolleksiya'), test: (p: any) => p.isNew },
        { slug: 'bestseller', name: t('Bestsellerlar'), season: t('Mijozlar tanlovi'), description: t('Eng ko\'p sotilganlar'), test: (p: any) => p.isBestSeller },
        { slug: 'sale', name: t('Chegirmalar'), season: t('Maxsus narxlar'), description: t('Tanlangan modellarga chegirma'), test: (p: any) => p.isSale },
        { slug: 'premium', name: t('Premium Line'), season: t('Ekskluziv'), description: t('Yuqori sifatli premium kiyimlar'), test: (p: any) => p.price > 1000000 },
      ];
      COLLECTIONS.length = 0;
      sets.forEach((c, i) => {
        const list = items.filter(c.test);
        if (list.length) COLLECTIONS.push({ id: i + 1, name: c.name, slug: c.slug, image: list[0].image, description: c.description, productCount: list.length, season: c.season });
      });
      setState('ready');
    }).catch(() => setState('error'));
  }, []);
  if (state === 'loading') return <Loader fullScreen />;
  if (state === 'error') return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 text-center p-6">
      <h1 className="text-2xl font-bold">{t('Server bilan aloqa yo\'q')}</h1>
      <p className="text-gray-500">{t('Mahsulotlarni yuklab bo\'lmadi. Backend (http://localhost:8000) ishlayotganini tekshiring.')}</p>
      <button className="px-6 py-3 rounded-xl bg-brand-600 text-white" onClick={() => location.reload()}>{t('Qayta urinish')}</button>
    </div>
  );
  return (
    <BrowserRouter>
      <AuthProvider>
      <ThemeProvider>
        <CartProvider>
          <WishlistProvider>
            <UIProvider>
              <ScrollToTop />
              <div className="min-h-screen bg-white text-gray-900">
                <Navbar />
                <main>
                  <Routes>
                    <Route path="/" element={<HomePage />} />
                    <Route path="/shop" element={<ShopPage />} />
                    <Route path="/product/:slug" element={<ProductPage />} />
                    <Route path="/checkout" element={<CheckoutPage />} />
                    <Route path="/login" element={<AuthPage mode="login" />} />
                    <Route path="/register" element={<AuthPage mode="register" />} />
                    <Route path="/account" element={<AccountPage />} />
                    <Route path="/about" element={<AboutPage />} />
                    <Route path="/p/:slug" element={<InfoPage />} />
                    <Route path="/contact" element={<ContactPage />} />
                    <Route path="*" element={<NotFoundPage />} />
                  </Routes>
                </main>
                <Footer />
                <SearchModal />
                <CartSidebar />
                <WishlistSidebar />
                <ToastContainer />
                <BackToTopButton />
              </div>
            </UIProvider>
          </WishlistProvider>
        </CartProvider>
      </ThemeProvider>
      </AuthProvider>
    </BrowserRouter>
  );
};


export default App;
