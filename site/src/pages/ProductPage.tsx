import { LOCALE, colorLabel, t } from '../i18n'
import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ShoppingBag, Heart, Truck, ShieldCheck, RefreshCw, ChevronRight, Plus, Minus, Check, Package, Info, Sparkles, CheckCircle } from 'lucide-react';
import { Features, ProductCard } from '../components/home';
import { Badge, Button, Rating } from '../components/ui';
import { useCart, useUI, useWishlist } from '../context/index';
import { PRODUCTS } from '../data/products';
import { api } from '../api';
import { ProductColor, ProductSize } from '../types/index';
import { formatPrice } from '../utils/format';

export const ProductPage: React.FC = () => {
  const { slug } = useParams();
  const navigate = useNavigate();
  const product = PRODUCTS.find(p => p.slug === slug);
  const [selectedImage, setSelectedImage] = useState(0);
  const [selectedColor, setSelectedColor] = useState<ProductColor | null>(null);
  const [selectedSize, setSelectedSize] = useState<ProductSize | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [activeTab, setActiveTab] = useState<'description' | 'features' | 'reviews' | 'care'>('description');
  const { addToCart } = useCart();
  const { addToWishlist, removeFromWishlist, isInWishlist } = useWishlist();
  const { addToast } = useUI();
  const [reviews, setReviews] = useState<{ id: number; author_name: string; rating: number; title: string; comment: string; created_at: string }[]>([]);
  const [rv, setRv] = useState({ rating: 5, author_name: '', comment: '' });
  const [rvBusy, setRvBusy] = useState(false);

  const loadReviews = (id: number) => api(`/products/${id}/reviews/`).then(setReviews).catch(() => {});
  useEffect(() => { if (product) loadReviews(product.id); }, [product?.id]); // eslint-disable-line

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product || rvBusy) return;
    setRvBusy(true);
    try {
      await api(`/products/${product.id}/reviews/`, { method: 'POST', auth: true, body: rv });
      addToast({ type: 'success', message: t('Sharhingiz uchun rahmat!') });
      setRv({ rating: 5, author_name: rv.author_name, comment: '' });
      await loadReviews(product.id);
    } catch (err: any) {
      addToast({ type: 'error', message: err?.message || t('Sharhni yuborib bo\'lmadi') });
    } finally {
      setRvBusy(false);
    }
  };

  useEffect(() => {
    if (product) {
      setSelectedColor(product.colors[0]);
      setSelectedSize(product.sizes.find(s => s.available) || null);
    }
    window.scrollTo(0, 0);
  }, [product]);

  if (!product) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Package className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h2 className="text-2xl font-bold mb-2">{t('Mahsulot topilmadi')}</h2>
          <Button onClick={() => navigate('/shop')}>{t('Do\'konga qaytish')}</Button>
        </div>
      </div>
    );
  }

  const relatedProducts = PRODUCTS.filter(p => p.category === product.category && p.id !== product.id).slice(0, 4);
  const productReviews = reviews;
  const inWishlist = isInWishlist(product.id);

  const handleAddToCart = () => {
    if (!selectedColor || !selectedSize) {
      addToast({ type: 'error', message: t('Iltimos, rang va o\'lchamni tanlang') });
      return;
    }
    addToCart(product, selectedColor, selectedSize, quantity);
    addToast({ type: 'success', message: t('Savatchaga qo\'shildi!') });
  };

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-sm text-gray-500 mb-8">
          <Link to="/" className="hover:text-brand-600">{t('Bosh sahifa')}</Link>
          <ChevronRight className="w-4 h-4" />
          <Link to="/shop" className="hover:text-brand-600">{t('Do\'kon')}</Link>
          <ChevronRight className="w-4 h-4" />
          <span className="text-gray-900">{product.title}</span>
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 mb-16">
          {/* Gallery */}
          <div>
            <div className="aspect-square rounded-3xl overflow-hidden bg-gray-100 mb-4">
              <img
                src={product.images[selectedImage]}
                alt={product.title}
                className="w-full h-full object-cover hover:scale-105 transition-transform duration-500"
              />
            </div>
            <div className="grid grid-cols-4 gap-3">
              {product.images.map((img, idx) => (
                <button
                  key={idx}
                  onClick={() => setSelectedImage(idx)}
                  className={`aspect-square rounded-xl overflow-hidden border-2 transition ${selectedImage === idx ? 'border-brand-600' : 'border-transparent hover:border-gray-300'}`}
                >
                  <img src={img} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          </div>

          {/* Info */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              {product.isNew && <Badge variant="new">{t('Yangi')}</Badge>}
              {product.isSale && product.discount && <Badge variant="sale">-{product.discount}%</Badge>}
              {product.isBestSeller && <Badge variant="bestseller">{t('Bestseller')}</Badge>}
            </div>

            <h1 className="text-3xl md:text-4xl font-bold mb-3">{product.title}</h1>

            <div className="flex items-center gap-3 mb-6">
              <Rating value={product.rating} />
              <span className="text-sm text-gray-500">{product.reviews > 0 ? `${product.rating} (${product.reviews} ${t('ta sharh')})` : t('Hali sharhlar yo\'q')}</span>
            </div>

            <div className="flex items-baseline gap-3 mb-6">
              <span className="text-4xl font-bold text-brand-600">{formatPrice(product.price)}</span>
              {product.originalPrice && (
                <span className="text-xl text-gray-400 line-through">{formatPrice(product.originalPrice)}</span>
              )}
            </div>

            <p className="text-gray-600 mb-8">{product.description}</p>

            {/* Colors */}
            <div className="mb-6">
              <h3 className="font-semibold mb-3">{t('Rang:')}<span className="text-brand-600">{selectedColor ? colorLabel(selectedColor.name) : ''}</span></h3>
              <div className="flex gap-3">
                {product.colors.map(color => (
                  <button
                    key={color.name}
                    onClick={() => setSelectedColor(color)}
                    className={`w-12 h-12 rounded-full border-2 transition ${selectedColor?.name === color.name ? 'border-brand-600 scale-110' : 'border-gray-200'}`}
                    style={{ backgroundColor: color.hex }}
                    title={colorLabel(color.name)}
                  />
                ))}
              </div>
            </div>

            {/* Sizes */}
            <div className="mb-6">
              <h3 className="font-semibold mb-3">{t('O\'lcham:')}</h3>
              <div className="flex flex-wrap gap-2">
                {product.sizes.map(size => (
                  <button
                    key={size.name}
                    onClick={() => size.available && setSelectedSize(size)}
                    disabled={!size.available}
                    className={`min-w-[60px] h-12 px-4 rounded-xl border-2 font-medium transition ${
                      selectedSize?.name === size.name ? 'bg-brand-600 text-white border-brand-600' :
                      size.available ? 'bg-white border-gray-300 hover:border-brand-600' :
                      'bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed line-through'
                    }`}
                  >
                    {size.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Quantity */}
            <div className="mb-8">
              <h3 className="font-semibold mb-3">{t('Miqdor:')}</h3>
              <div className="inline-flex items-center border-2 rounded-xl overflow-hidden">
                <button onClick={() => setQuantity(Math.max(1, quantity - 1))} className="w-12 h-12 hover:bg-gray-100 transition">
                  <Minus className="w-4 h-4 mx-auto" />
                </button>
                <span className="w-16 text-center font-bold">{quantity}</span>
                <button onClick={() => setQuantity(quantity + 1)} className="w-12 h-12 hover:bg-gray-100 transition">
                  <Plus className="w-4 h-4 mx-auto" />
                </button>
              </div>
              <p className="text-sm text-gray-500 mt-2">{t('Omborda:')} {product.stockCount} {t('dona')}</p>
            </div>

            {/* Actions */}
            <div className="flex gap-3 mb-8">
              <Button variant="primary" size="lg" className="flex-1" onClick={handleAddToCart}>
                <ShoppingBag className="w-5 h-5" /> {t("Savatchaga qo'shish")}
              </Button>
              <button
                onClick={() => inWishlist ? removeFromWishlist(product.id) : addToWishlist(product)}
                className={`w-14 h-14 rounded-full border-2 flex items-center justify-center transition ${inWishlist ? 'bg-red-50 border-red-500' : 'border-gray-300 hover:border-brand-600'}`}
              >
                <Heart className={`w-5 h-5 ${inWishlist ? 'fill-red-500 text-red-500' : ''}`} />
              </button>
            </div>

            {/* Features */}
            <div className="grid grid-cols-2 gap-3 pt-6 border-t">
              {[
                { icon: <Truck className="w-5 h-5" />, text: t('Bepul yetkazish') },
                { icon: <RefreshCw className="w-5 h-5" />, text: t('14 kun qaytarish') },
                { icon: <ShieldCheck className="w-5 h-5" />, text: t('Original mahsulot') },
                { icon: <Package className="w-5 h-5" />, text: t('Tez yetkazish') }
              ].map((f, i) => (
                <div key={i} className="flex items-center gap-2 text-sm text-gray-600">
                  <span className="text-brand-600">{f.icon}</span>
                  {f.text}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="mb-16">
          <div className="flex gap-8 border-b mb-8 overflow-x-auto">
            {[
              { id: 'description', label: t('Tavsif') },
              { id: 'features', label: t('Xususiyatlar') },
              { id: 'reviews', label: `${t('Sharhlar')} (${productReviews.length})` },
              { id: 'care', label: t('Parvarish') }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`pb-4 font-medium whitespace-nowrap transition ${activeTab === tab.id ? 'text-brand-600 border-b-2 border-brand-600' : 'text-gray-500 hover:text-gray-900'}`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="prose max-w-none">
            {activeTab === 'description' && <p className="text-gray-700 leading-relaxed">{product.description}</p>}
            {activeTab === 'features' && (
              <ul className="space-y-2">
                {product.features.map((f, i) => (
                  <li key={i} className="flex items-center gap-2 text-gray-700">
                    <Check className="w-5 h-5 text-green-500" /> {f}
                  </li>
                ))}
              </ul>
            )}
            {activeTab === 'reviews' && (
              <div className="space-y-6">
                {productReviews.length === 0 && <p className="text-gray-500">{t('Hali sharhlar yo\'q. Birinchi bo\'lib sharh qoldiring!')}</p>}
                {productReviews.map(review => (
                  <div key={review.id} className="p-6 bg-gray-50 rounded-2xl">
                    <div className="flex items-center justify-between mb-2">
                      <p className="font-bold">{review.author_name}</p>
                      <Rating value={review.rating} size="sm" />
                    </div>
                    {review.title && <h4 className="font-bold mb-1">{review.title}</h4>}
                    <p className="text-gray-700 mb-2">{review.comment}</p>
                    <p className="text-sm text-gray-500">{new Date(review.created_at).toLocaleDateString(LOCALE)}</p>
                  </div>
                ))}
                <form onSubmit={submitReview} className="p-6 border border-gray-200 rounded-2xl space-y-4">
                  <h4 className="font-bold">{t('Sharh qoldirish')}</h4>
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map(n => (
                      <button type="button" key={n} onClick={() => setRv({ ...rv, rating: n })} aria-label={`${n} ${t('yulduz')}`}
                        className={`text-3xl leading-none ${n <= rv.rating ? 'text-yellow-400' : 'text-gray-300'}`}>★</button>
                    ))}
                  </div>
                  <input value={rv.author_name} onChange={e => setRv({ ...rv, author_name: e.target.value })} placeholder={t('Ismingiz')}
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none focus:border-brand-600" required />
                  <textarea value={rv.comment} onChange={e => setRv({ ...rv, comment: e.target.value })} placeholder={t('Fikringiz')} rows={3}
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none focus:border-brand-600" required />
                  <Button type="submit" disabled={rvBusy}>{t('Yuborish')}</Button>
                </form>
              </div>
            )}
            {activeTab === 'care' && (
              <ul className="space-y-2">
                {product.careInstructions.map((c, i) => (
                  <li key={i} className="flex items-center gap-2 text-gray-700">
                    <Sparkles className="w-5 h-5 text-brand-600" /> {c}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Related */}
        {relatedProducts.length > 0 && (
          <section>
            <h2 className="text-3xl font-bold mb-8">{t('O\'xshash mahsulotlar')}</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
              {relatedProducts.map((p, idx) => (
                <ProductCard key={p.id} product={p} index={idx} />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};

