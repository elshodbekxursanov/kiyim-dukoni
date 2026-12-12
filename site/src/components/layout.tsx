import { LANGS, colorLabel, getLang, setLang, t } from '../i18n'
import React, { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { ShoppingBag, Search, Menu, X, Heart, Truck, ShieldCheck, RefreshCw, ArrowRight, Plus, Minus, Clock, MapPin, Phone, Mail, Instagram, Facebook, Youtube, Send, Gift, Sparkles, Moon, Sun, Trash2, User as UserIcon } from 'lucide-react';
import { Button, Marquee } from '../components/ui';
import { useAuth } from '../context/auth';
import { useSiteInfo } from '../hooks/siteinfo';
import { useCart, useTheme, useUI, useWishlist } from '../context/index';
import { PRODUCTS } from '../data/products';
import { formatPrice } from '../utils/format';

export const AnnouncementBar: React.FC = () => (
  <div className="bg-gradient-to-r from-brand-600 via-purple-600 to-pink-600 text-white py-2 overflow-hidden">
    <Marquee>
      <div className="flex items-center gap-8 px-4 text-sm font-medium">
        <span className="flex items-center gap-2"><Truck className="w-4 h-4" />{t('Bepul yetkazib berish 500,000 so\'mdan ortiq buyurtmalarga')}</span>
        <span className="flex items-center gap-2"><Gift className="w-4 h-4" />{t('Yangi a\'zolarga 10% chegirma')}</span>
        <span className="flex items-center gap-2"><ShieldCheck className="w-4 h-4" />{t('100% Original mahsulotlar')}</span>
        <span className="flex items-center gap-2"><RefreshCw className="w-4 h-4" />{t('14 kun ichida qaytarish')}</span>
      </div>
    </Marquee>
  </div>
);

export const Navbar: React.FC = () => {
  const { user: authUser } = useAuth();
  const [isScrolled, setIsScrolled] = useState(false);
  const { totalItems, setIsCartOpen } = useCart();
  const { items: wishlistItems, setIsWishlistOpen } = useWishlist();
  const { setIsSearchOpen, isMobileMenuOpen, setIsMobileMenuOpen } = useUI();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 50);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [location.pathname]);

  const navLinks = [
    { name: t('Bosh sahifa'), path: '/' },
    { name: t('Do\'kon'), path: '/shop' },
    { name: t('Erkaklar'), path: '/shop?category=erkaklar' },
    { name: t('Ayollar'), path: '/shop?category=ayollar' },
    { name: t('Yangiliklar'), path: '/shop?filter=new' }
  ];

  return (
    <>
      <AnnouncementBar />
      <nav className={`sticky top-0 z-50 transition-all duration-300 ${isScrolled ? 'bg-white/90 backdrop-blur-xl shadow-lg' : 'bg-white'}`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 lg:h-20">
            {/* Logo */}
            <Link to="/" className="flex items-center gap-2 group">
              <div className="w-10 h-10 gradient-bg rounded-xl flex items-center justify-center transform group-hover:rotate-12 transition-transform duration-300">
                <Sparkles className="w-6 h-6 text-white" />
              </div>
              <span className="text-2xl font-bold tracking-tighter">
                VELORA<span className="gradient-text">.</span>
              </span>
            </Link>

            {/* Desktop Nav */}
            <div className="hidden lg:flex items-center gap-8">
              {navLinks.map(link => (
                <Link
                  key={link.path}
                  to={link.path}
                  className={`text-sm font-medium transition-colors relative group ${location.pathname === link.path ? 'text-brand-600' : 'text-gray-700 hover:text-brand-600'}`}
                >
                  {link.name}
                  <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-brand-600 transition-all duration-300 group-hover:w-full"></span>
                </Link>
              ))}
            </div>

            {/* Icons */}
            <div className="flex items-center gap-2">
              <div className="hidden sm:flex items-center border border-gray-200 rounded-full overflow-hidden text-[11px] font-semibold" role="group" aria-label="Language">
                {LANGS.map(l => (
                  <button key={l} onClick={() => setLang(l)} aria-pressed={getLang() === l}
                    className={`px-2.5 py-1.5 transition ${getLang() === l ? 'bg-gray-900 text-white' : 'hover:bg-gray-100'}`}>{l.toUpperCase()}</button>
                ))}
              </div>
              <button onClick={() => setIsSearchOpen(true)} className="p-2 hover:bg-gray-100 rounded-full transition">
                <Search className="w-5 h-5" />
              </button>
              <button onClick={toggleTheme} className="p-2 hover:bg-gray-100 rounded-full transition hidden sm:block">
                {theme === 'light' ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
              </button>
              <Link to={authUser ? '/account' : '/login'} aria-label={authUser ? t('Hisobim') : t('Kirish')} title={authUser ? authUser.email : t('Kirish')} className="p-2 hover:bg-gray-100 rounded-full transition relative">
                <UserIcon className="w-5 h-5" />
                {authUser && <span className="absolute top-1 right-1 w-2 h-2 bg-green-500 rounded-full" />}
              </Link>
              <button onClick={() => setIsWishlistOpen(true)} className="p-2 hover:bg-gray-100 rounded-full transition relative">
                <Heart className="w-5 h-5" />
                {wishlistItems.length > 0 && (
                  <span className="absolute top-0 right-0 w-4 h-4 bg-red-500 text-white text-[10px] rounded-full flex items-center justify-center font-bold">
                    {wishlistItems.length}
                  </span>
                )}
              </button>
              <button onClick={() => setIsCartOpen(true)} className="p-2 hover:bg-gray-100 rounded-full transition relative">
                <ShoppingBag className="w-5 h-5" />
                {totalItems > 0 && (
                  <span className="absolute top-0 right-0 w-4 h-4 bg-brand-600 text-white text-[10px] rounded-full flex items-center justify-center font-bold animate-scale-in">
                    {totalItems}
                  </span>
                )}
              </button>
              <button onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} className="lg:hidden p-2 hover:bg-gray-100 rounded-full transition">
                {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Menu */}
        {isMobileMenuOpen && (
          <div className="lg:hidden bg-white border-t border-gray-100 animate-slide-down">
            <div className="px-4 py-6 space-y-2">
              {navLinks.map(link => (
                <Link
                  key={link.path}
                  to={link.path}
                  className="block px-4 py-3 rounded-xl hover:bg-gray-50 font-medium transition"
                >
                  {link.name}
                </Link>
              ))}
              <div className="flex gap-2 px-4 pt-3">
                {LANGS.map(l => (
                  <button key={l} onClick={() => setLang(l)}
                    className={`flex-1 py-2 rounded-xl text-sm font-semibold border ${getLang() === l ? 'bg-gray-900 text-white border-gray-900' : 'border-gray-200'}`}>{l.toUpperCase()}</button>
                ))}
              </div>
            </div>
          </div>
        )}
      </nav>
    </>
  );
};

export const Footer: React.FC = () => {
  const { info, pages } = useSiteInfo();
  const social: [string | undefined, React.ElementType, string][] = [[info?.instagram_url, Instagram, 'Instagram'], [info?.facebook_url, Facebook, 'Facebook'], [info?.telegram_url, Send, 'Telegram'], [info?.youtube_url, Youtube, 'YouTube']];
  const page = (slug: string) => `/p/${slug}`;
  const help = pages.filter(p => ['delivery', 'returns', 'size-guide', 'faq'].includes(p.slug));
  const legal = pages.filter(p => ['privacy', 'terms', 'cookies'].includes(p.slug));
  return (
  <footer className="bg-gray-900 text-gray-300 pt-20 pb-8">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12 mb-12">
        <div>
          <div className="flex items-center gap-2 mb-4">
            <div className="w-10 h-10 gradient-bg rounded-xl flex items-center justify-center">
              <Sparkles className="w-6 h-6 text-white" />
            </div>
            <span className="text-2xl font-bold text-white tracking-tighter">VELORA<span className="gradient-text">.</span></span>
          </div>
          <p className="text-sm text-gray-400 mb-6">{t('Sifat va uslub uyg\'unligi. Biz bilan zamonaviy va didli bo\'ling.')}</p>
          <div className="flex gap-3">
            {social.filter(([u]) => u).map(([u, Icon, name]) => (
              <a key={name} href={u} target="_blank" rel="noopener noreferrer" aria-label={name} className="w-10 h-10 rounded-full bg-gray-800 hover:bg-brand-600 flex items-center justify-center transition-all duration-300 hover:scale-110">
                <Icon className="w-4 h-4" />
              </a>
            ))}
          </div>
        </div>

        <div>
          <h4 className="text-white font-bold mb-6">{t('Menyu')}</h4>
          <ul className="space-y-3 text-sm">
            {([[t('Bosh sahifa'), '/'], [t('Do\'kon'), '/shop'], [t('Erkaklar'), '/shop?category=erkaklar'], [t('Ayollar'), '/shop?category=ayollar'], [t('Biz haqimizda'), '/about']] as [string, string][]).map(([item, to]) => (
              <li key={item}><Link to={to} className="hover:text-brand-400 transition">{item}</Link></li>
            ))}
          </ul>
        </div>

        <div>
          <h4 className="text-white font-bold mb-6">{t('Yordam')}</h4>
          <ul className="space-y-3 text-sm">
            {help.map(p => <li key={p.slug}><Link to={page(p.slug)} className="hover:text-brand-400 transition">{p.title}</Link></li>)}
            <li><Link to="/contact" className="hover:text-brand-400 transition">{t('Aloqa')}</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-white font-bold mb-6">{t('Aloqa')}</h4>
          <ul className="space-y-3 text-sm">
            {info?.address && <li className="flex items-center gap-2"><MapPin className="w-4 h-4" />{info.maps_url ? <a href={info.maps_url} target="_blank" rel="noopener noreferrer" className="hover:text-brand-400 transition">{info.address}</a> : info.address}</li>}
            {info?.phone && <li className="flex items-center gap-2"><Phone className="w-4 h-4" /><a href={'tel:' + info.phone.replace(/[^+\d]/g, '')} className="hover:text-brand-400 transition">{info.phone}</a></li>}
            {info?.email && <li className="flex items-center gap-2"><Mail className="w-4 h-4" /><a href={'mailto:' + info.email} className="hover:text-brand-400 transition">{info.email}</a></li>}
            {info?.work_hours && <li className="flex items-center gap-2"><Clock className="w-4 h-4" /> {info.work_hours}</li>}
          </ul>
        </div>
      </div>

      <div className="pt-8 border-t border-gray-800 flex flex-col md:flex-row justify-between items-center gap-4">
        <p className="text-sm text-gray-500">{t('&copy; 2026 VELORA. Barcha huquqlar himoyalangan.')}</p>
        <div className="flex gap-4 text-sm">
          {legal.map(p => <Link key={p.slug} to={page(p.slug)} className="hover:text-brand-400 transition">{p.title}</Link>)}
        </div>
      </div>
    </div>
  </footer>
);
};

export const SearchModal: React.FC = () => {
  const { isSearchOpen, setIsSearchOpen } = useUI();
  const [query, setQuery] = useState('');
  const navigate = useNavigate();

  const results = useMemo(() => {
    if (!query.trim()) return [];
    return PRODUCTS.filter(p => p.title.toLowerCase().includes(query.toLowerCase())).slice(0, 6);
  }, [query]);

  if (!isSearchOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm animate-fade-in" onClick={() => setIsSearchOpen(false)}>
      <div className="max-w-3xl mx-auto mt-20 bg-white rounded-2xl shadow-2xl p-6 animate-scale-in" onClick={e => e.stopPropagation()}>
        <div className="flex items-center gap-3 border-b border-gray-200 pb-4 mb-4">
          <Search className="w-5 h-5 text-gray-400" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder={t('Mahsulot qidirish...')}
            className="flex-1 text-lg outline-none"
          />
          <button onClick={() => setIsSearchOpen(false)} className="p-1 hover:bg-gray-100 rounded-full">
            <X className="w-5 h-5" />
          </button>
        </div>

        {results.length > 0 && (
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {results.map(product => (
              <Link
                key={product.id}
                to={`/product/${product.slug}`}
                onClick={() => setIsSearchOpen(false)}
                className="flex items-center gap-4 p-3 rounded-xl hover:bg-gray-50 transition"
              >
                <img src={product.image} alt={product.title} className="w-16 h-16 rounded-lg object-cover" />
                <div className="flex-1">
                  <p className="font-medium">{product.title}</p>
                  <p className="text-sm text-brand-600 font-bold">{formatPrice(product.price)}</p>
                </div>
              </Link>
            ))}
          </div>
        )}

        {query && results.length === 0 && (
          <p className="text-center text-gray-500 py-8">{t('Hech narsa topilmadi')}</p>
        )}
      </div>
    </div>
  );
};

export const CartSidebar: React.FC = () => {
  const { items, isCartOpen, setIsCartOpen, removeFromCart, updateQuantity, totalPrice, totalItems } = useCart();
  const navigate = useNavigate();

  if (!isCartOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm animate-fade-in" onClick={() => setIsCartOpen(false)}>
      <div className="absolute right-0 top-0 bottom-0 w-full max-w-md bg-white shadow-2xl flex flex-col" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <ShoppingBag className="w-5 h-5" /> {t('Savatcha')} ({totalItems})
          </h2>
          <button onClick={() => setIsCartOpen(false)} className="p-2 hover:bg-gray-100 rounded-full">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {items.length === 0 ? (
            <div className="text-center py-20">
              <ShoppingBag className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500">{t('Savatcha bo\'sh')}</p>
            </div>
          ) : (
            <div className="space-y-4">
              {items.map(item => (
                <div key={item.id} className="flex gap-4 p-3 bg-gray-50 rounded-xl">
                  <img src={item.product.image} alt={item.product.title} className="w-20 h-20 rounded-lg object-cover" />
                  <div className="flex-1">
                    <h3 className="font-medium text-sm line-clamp-1">{item.product.title}</h3>
                    <p className="text-xs text-gray-500">{colorLabel(item.selectedColor.name)} / {item.selectedSize.name}</p>
                    <p className="text-brand-600 font-bold text-sm mt-1">{formatPrice(item.product.price)}</p>
                    <div className="flex items-center gap-2 mt-2">
                      <button onClick={() => updateQuantity(item.id, item.quantity - 1)} className="w-6 h-6 rounded-full bg-white border flex items-center justify-center hover:bg-gray-100">
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="text-sm font-medium w-6 text-center">{item.quantity}</span>
                      <button onClick={() => updateQuantity(item.id, item.quantity + 1)} className="w-6 h-6 rounded-full bg-white border flex items-center justify-center hover:bg-gray-100">
                        <Plus className="w-3 h-3" />
                      </button>
                      <button onClick={() => removeFromCart(item.id)} className="ml-auto text-red-500 hover:text-red-700">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t p-6 space-y-4">
            <div className="flex justify-between text-lg font-bold">
              <span>{t('Jami:')}</span>
              <span className="text-brand-600">{formatPrice(totalPrice)}</span>
            </div>
            <Button variant="primary" size="lg" className="w-full" onClick={() => { setIsCartOpen(false); navigate('/checkout'); }}>
              Rasmiylashtirish <ArrowRight className="w-5 h-5" />
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};

export const WishlistSidebar: React.FC = () => {
  const { items, isWishlistOpen, setIsWishlistOpen, removeFromWishlist } = useWishlist();
  const navigate = useNavigate();

  if (!isWishlistOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm animate-fade-in" onClick={() => setIsWishlistOpen(false)}>
      <div className="absolute right-0 top-0 bottom-0 w-full max-w-md bg-white shadow-2xl flex flex-col" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Heart className="w-5 h-5 text-red-500" /> {t('Sevimlilar')} ({items.length})
          </h2>
          <button onClick={() => setIsWishlistOpen(false)} className="p-2 hover:bg-gray-100 rounded-full">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {items.length === 0 ? (
            <div className="text-center py-20">
              <Heart className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500">{t('Sevimlilar bo\'sh')}</p>
            </div>
          ) : (
            <div className="space-y-4">
              {items.map(product => (
                <div key={product.id} className="flex gap-4 p-3 bg-gray-50 rounded-xl">
                  <img src={product.image} alt={product.title} className="w-20 h-20 rounded-lg object-cover" />
                  <div className="flex-1">
                    <h3 className="font-medium text-sm line-clamp-1">{product.title}</h3>
                    <p className="text-brand-600 font-bold text-sm mt-1">{formatPrice(product.price)}</p>
                    <button onClick={() => removeFromWishlist(product.id)} className="text-red-500 hover:text-red-700 mt-2">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t p-6">
            <Button variant="primary" size="lg" className="w-full" onClick={() => { setIsWishlistOpen(false); navigate('/shop'); }}>{t('Xarid qilish')}</Button>
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================
