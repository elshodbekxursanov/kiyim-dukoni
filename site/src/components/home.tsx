import { colorLabel, t } from '../i18n'
import { AnimatePresence, motion } from 'framer-motion';
import React, { useState, useEffect, FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ShoppingBag, Heart, Truck, ShieldCheck, RefreshCw, ArrowRight, Instagram, Send, Award, Sparkles } from 'lucide-react';
import { AnimatedSection, Badge, Button, Rating } from '../components/ui';
import { useCart, useCountUp, useUI, useWishlist } from '../context/index';
import { CATEGORIES } from '../data/categories';
import { COLLECTIONS } from '../data/collections';
import { api } from '../api';
import { PRODUCTS } from '../data/products';
import { Product } from '../types/index';
import { formatNumber, formatPrice } from '../utils/format';

export const Hero: React.FC = () => {
  const [currentSlide, setCurrentSlide] = useState(0);
  const slides = [
    {
      image: "/media/seed/hero-couple.jpg?v=3",
      title: t('Yangi Kolleksiya'),
      subtitle: t('2026 Qish'),
      description: t('Eng zamonaviy va sifatli kiyimlar bilan o\'z uslubingizni yarating'),
      cta: t('Xarid qilish'),
      link: "/shop"
    },
    {
      image: "https://images.unsplash.com/photo-1490481651871-ab68de25d43d?w=1600",
      title: t('Premium Line'),
      subtitle: t("Ekskluziv"),
      description: t('Haqiqiy teri va qimmatbaho matolardan tayyorlangan'),
      cta: t('Ko\'rish'),
      link: "/shop?filter=premium"
    },
    {
      image: "https://images.unsplash.com/photo-1469334031218-e382a71b716b?w=1600",
      title: t('Yozgi Uslub'),
      subtitle: t('2026 Yoz'),
      description: t('Yengil va yorqin kiyimlar bilan yozni kutib oling'),
      cta: t('Kolleksiya'),
      link: "/shop?season=summer"
    }
  ];

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSlide(prev => (prev + 1) % slides.length);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  return (
    <section className="relative h-[90vh] overflow-hidden bg-[#161513]">
      <AnimatePresence>
        <motion.div
          key={currentSlide}
          initial={{ opacity: 0, scale: 1.1 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          transition={{ duration: 1 }}
          className="absolute inset-0"
        >
          <img src={slides[currentSlide].image} alt="" className={slides[currentSlide].image.startsWith('/media') ? 'absolute right-0 top-0 w-full h-auto object-cover object-top lg:h-full lg:w-auto lg:max-w-[72%]' : 'w-full h-full object-cover object-top'} />
          <div className="absolute inset-0 bg-gradient-to-t lg:bg-gradient-to-r from-[#161513] via-[#161513]/55 to-black/0 lg:from-black/72 lg:via-black/38"></div>
          <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/45 to-transparent"></div>
        </motion.div>
      </AnimatePresence>

      <div className="relative z-10 h-full flex items-end pb-14 lg:pb-0 lg:items-center">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
          <div className="max-w-2xl text-white [text-shadow:0_2px_14px_rgba(0,0,0,.55)]">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="inline-block px-4 py-2 border border-white/30 rounded-full text-xs uppercase tracking-widest mb-6 backdrop-blur-sm bg-white/10"
            >
              {slides[currentSlide].subtitle}
            </motion.div>
            <motion.h1
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4, duration: 0.8 }}
              className="text-5xl md:text-7xl font-bold mb-6 leading-tight"
            >
              {slides[currentSlide].title}
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.6 }}
              className="text-lg text-gray-200 mb-8 max-w-lg"
            >
              {slides[currentSlide].description}
            </motion.p>
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.8 }}
              className="flex flex-wrap gap-4"
            >
              <Link to={slides[currentSlide].link}>
                <Button variant="primary" size="lg">
                  {slides[currentSlide].cta} <ArrowRight className="w-5 h-5" />
                </Button>
              </Link>
              <Link to="/shop">
                <Button variant="outline" size="lg" className="text-white border-white hover:bg-white hover:text-gray-900">
                  {t("Ko'proq")}
                </Button>
              </Link>
            </motion.div>
          </div>
        </div>
      </div>

      {/* Slide indicators */}
      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex gap-2 z-10">
        {slides.map((_, i) => (
          <button
            key={i}
            onClick={() => setCurrentSlide(i)}
            className={`h-1 rounded-full transition-all duration-300 ${i === currentSlide ? 'w-12 bg-white' : 'w-6 bg-white/50'}`}
          />
        ))}
      </div>
    </section>
  );
};

export const Categories: React.FC = () => (
  <section className="py-20 bg-white">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <AnimatedSection>
        <div className="text-center mb-12">
          <h2 className="text-4xl md:text-5xl font-bold mb-4">{t('Kategoriyalar')}</h2>
          <p className="text-gray-500 max-w-2xl mx-auto">{t('O\'zingizga mos kategoriyani tanlang')}</p>
        </div>
      </AnimatedSection>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {CATEGORIES.map((cat, idx) => (
          <AnimatedSection key={cat.id} delay={idx * 100}>
            <Link
              to={`/shop?category=${cat.slug}`}
              className="group relative aspect-square rounded-2xl overflow-hidden shadow-lg hover:shadow-2xl transition-all duration-500"
            >
              <img src={cat.image} alt={cat.name} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent"></div>
              <div className="absolute bottom-0 left-0 right-0 p-4 text-white">
                <h3 className="font-bold text-lg">{cat.name}</h3>
                <p className="text-xs text-gray-300">{cat.productCount} {t('mahsulot')}</p>
              </div>
            </Link>
          </AnimatedSection>
        ))}
      </div>
    </div>
  </section>
);

export const ProductCard: React.FC<{ product: Product; index?: number }> = ({ product, index = 0 }) => {
  const { addToWishlist, removeFromWishlist, isInWishlist } = useWishlist();
  const { addToCart } = useCart();
  const { addToast } = useUI();
  const inWishlist = isInWishlist(product.id);

  const handleAddToCart = () => {
    addToCart(product, product.colors[0], product.sizes[0], 1);
    addToast({ type: 'success', message: `${product.title}: ${t("savatchaga qo'shildi")}` });
  };

  return (
    <AnimatedSection delay={index * 50}>
      <div className="group relative bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-2xl transition-all duration-500 border border-gray-100">
        <div className="relative aspect-[3/4] overflow-hidden bg-gray-100">
          <Link to={`/product/${product.slug}`}>
            <img
              src={product.image}
              alt={product.title}
              className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
            />
          </Link>

          {/* Badges */}
          <div className="absolute top-3 left-3 flex flex-col gap-2">
            {product.isNew && <Badge variant="new">{t('Yangi')}</Badge>}
            {product.isSale && product.discount && <Badge variant="sale">-{product.discount}%</Badge>}
            {product.isBestSeller && <Badge variant="bestseller">{t('Top')}</Badge>}
          </div>

          {/* Wishlist */}
          <button
            onClick={() => inWishlist ? removeFromWishlist(product.id) : addToWishlist(product)}
            className="absolute top-3 right-3 w-10 h-10 bg-white/90 backdrop-blur rounded-full flex items-center justify-center shadow-md hover:scale-110 transition-transform"
          >
            <Heart className={`w-5 h-5 ${inWishlist ? 'fill-red-500 text-red-500' : 'text-gray-700'}`} />
          </button>

          {/* Quick Add */}
          <div className="absolute bottom-0 left-0 right-0 p-4 translate-y-full group-hover:translate-y-0 transition-transform duration-300">
            <Button variant="primary" size="md" className="w-full" onClick={handleAddToCart}>
              <ShoppingBag className="w-4 h-4" /> {t('Savatchaga')}
            </Button>
          </div>
        </div>

        <div className="p-4">
          <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">{product.subcategory}</p>
          <Link to={`/product/${product.slug}`}>
            <h3 className="font-bold text-base mb-2 line-clamp-1 group-hover:text-brand-600 transition-colors">{product.title}</h3>
          </Link>
          <div className="flex items-center gap-2 mb-2">
            <Rating value={product.rating} size="sm" />
            <span className="text-xs text-gray-500">({product.reviews})</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-lg font-bold text-brand-600">{formatPrice(product.price)}</span>
            {product.originalPrice && (
              <span className="text-sm text-gray-400 line-through">{formatPrice(product.originalPrice)}</span>
            )}
          </div>
          <div className="flex gap-1 mt-3">
            {product.colors.slice(0, 4).map(color => (
              <div
                key={color.name}
                className="w-4 h-4 rounded-full border-2 border-white shadow-sm"
                style={{ backgroundColor: color.hex }}
                title={colorLabel(color.name)}
              />
            ))}
          </div>
        </div>
      </div>
    </AnimatedSection>
  );
};

export const FeaturedProducts: React.FC = () => {
  const featured = PRODUCTS.filter(p => p.isFeatured).slice(0, 8);

  return (
    <section className="py-20 bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <AnimatedSection>
          <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-12 gap-4">
            <div>
              <h2 className="text-4xl md:text-5xl font-bold mb-3">{t('Tanlangan mahsulotlar')}</h2>
              <p className="text-gray-500 max-w-md">{t('Eng yaxshilari siz uchun')}</p>
            </div>
            <Link to="/shop" className="group flex items-center gap-2 text-brand-600 font-semibold hover:text-brand-700">
              {t("Barchasini ko'rish")} <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>
        </AnimatedSection>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">
          {featured.map((product, idx) => (
            <ProductCard key={product.id} product={product} index={idx} />
          ))}
        </div>
      </div>
    </section>
  );
};

export const Collections: React.FC = () => (
  <section className="py-20 bg-white">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <AnimatedSection>
        <div className="text-center mb-12">
          <h2 className="text-4xl md:text-5xl font-bold mb-4">{t('Kolleksiyalar')}</h2>
          <p className="text-gray-500">{t('Mavsumiy va ekskluziv to\'plamlar')}</p>
        </div>
      </AnimatedSection>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {COLLECTIONS.slice(0, 4).map((col, idx) => (
          <AnimatedSection key={col.id} delay={idx * 100}>
            <Link to={`/shop?filter=${col.slug}`} className="group relative h-80 rounded-3xl overflow-hidden shadow-lg hover:shadow-2xl transition-all duration-500">
              <img src={col.image} alt={col.name} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent"></div>
              <div className="absolute bottom-0 left-0 right-0 p-8 text-white">
                <p className="text-sm uppercase tracking-widest mb-2 opacity-80">{col.season}</p>
                <h3 className="text-3xl font-bold mb-2">{col.name}</h3>
                <p className="text-sm text-gray-200 mb-4">{col.description}</p>
                <div className="flex items-center gap-2 group-hover:gap-4 transition-all">
                  <span className="font-medium">{t('Kolleksiyani ko\'rish')}</span>
                  <ArrowRight className="w-5 h-5" />
                </div>
              </div>
            </Link>
          </AnimatedSection>
        ))}
      </div>
    </div>
  </section>
);

export const Features: React.FC = () => {
  const features = [
    { icon: <Truck className="w-8 h-8" />, title: t('Tezkor Yetkazish'), desc: t('24 soat ichida O\'zbekiston bo\'ylab') },
    { icon: <ShieldCheck className="w-8 h-8" />, title: t('100% Original'), desc: t('Faqat sertifikatlangan mahsulotlar') },
    { icon: <RefreshCw className="w-8 h-8" />, title: t('Qaytarish Kafolati'), desc: t('14 kun ichida almashtirish') },
    { icon: <Award className="w-8 h-8" />, title: t('Premium Sifat'), desc: t('Eng yaxshi materiallar') }
  ];

  return (
    <section className="py-20 bg-gradient-to-br from-brand-50 via-white to-purple-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          {features.map((f, idx) => (
            <AnimatedSection key={idx} delay={idx * 100}>
              <div className="text-center p-6 rounded-2xl bg-white hover:shadow-xl transition-all duration-300 group cursor-pointer">
                <div className="w-16 h-16 gradient-bg rounded-2xl flex items-center justify-center mx-auto mb-4 text-white group-hover:scale-110 group-hover:rotate-6 transition-transform duration-300">
                  {f.icon}
                </div>
                <h3 className="font-bold mb-2 group-hover:text-brand-600 transition-colors">{f.title}</h3>
                <p className="text-sm text-gray-500">{f.desc}</p>
              </div>
            </AnimatedSection>
          ))}
        </div>
      </div>
    </section>
  );
};

export const Stats: React.FC = () => {
  const stats = [
    { label: t('Mijozlar'), value: 50000, suffix: "+" },
    { label: t('Mahsulotlar'), value: 1200, suffix: "+" },
    { label: t('Shaharlar'), value: 45, suffix: "" },
    { label: t('Yillik tajriba'), value: 10, suffix: "+" }
  ];

  return (
    <section className="py-20 gradient-bg text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
          {stats.map((stat, idx) => {
            const { count, ref } = useCountUp(stat.value);
            return (
              <div key={idx} className="text-center">
                <span ref={ref} className="text-5xl md:text-6xl font-bold block mb-2">
                  {formatNumber(count)}{stat.suffix}
                </span>
                <p className="text-white/80 uppercase tracking-wider text-sm">{stat.label}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export const Testimonials: React.FC = () => {
  const [list, setList] = useState<{ id: number; author_name: string; rating: number; comment: string }[]>([]);
  useEffect(() => { api('/reviews/featured/').then(setList).catch(() => {}); }, []);
  if (list.length === 0) return null; // only real customer reviews are shown
  return (
  <section className="py-20 bg-white">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <AnimatedSection>
        <div className="text-center mb-12">
          <h2 className="text-4xl md:text-5xl font-bold mb-4">{t('Mijozlar fikri')}</h2>
          <p className="text-gray-500">{t('Bizning mijozlarimiz nima deydi')}</p>
        </div>
      </AnimatedSection>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {list.map((t, idx) => (
          <AnimatedSection key={t.id} delay={idx * 100}>
            <div className="p-6 rounded-2xl bg-gray-50 hover:bg-white hover:shadow-xl transition-all duration-300 h-full">
              <Rating value={t.rating} />
              <p className="text-gray-700 my-4 italic">"{t.comment}"</p>
              <p className="font-bold pt-4 border-t border-gray-200">{t.author_name}</p>
            </div>
          </AnimatedSection>
        ))}
      </div>
    </div>
  </section>
  );
};

export const Newsletter: React.FC = () => {
  const [email, setEmail] = useState('');
  const { addToast } = useUI();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email) return;
    try {
      await api('/newsletter/', { method: 'POST', body: { email } });
      addToast({ type: 'success', message: t('Muvaffaqiyatli obuna bo\'ldingiz!') });
      setEmail('');
    } catch (err: any) {
      addToast({ type: 'error', message: err?.message || t('Obuna bo\'lib bo\'lmadi') });
    }
  };

  return (
    <section className="py-20 bg-gray-900 text-white relative overflow-hidden">
      <div className="absolute top-0 right-0 w-96 h-96 bg-brand-600 rounded-full filter blur-[120px] opacity-30"></div>
      <div className="absolute bottom-0 left-0 w-64 h-64 bg-pink-600 rounded-full filter blur-[100px] opacity-30"></div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-10">
        <AnimatedSection>
          <Sparkles className="w-12 h-12 mx-auto mb-6 text-brand-400" />
          <h2 className="text-4xl md:text-5xl font-bold mb-6">{t('Yangiliklardan xabardor bo\'ling')}</h2>
          <p className="text-gray-400 mb-10 max-w-lg mx-auto">{t('Maxsus chegirmalar va yangi kolleksiyalar haqida birinchi bo\'lib bilib oling')}</p>
          <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-4 max-w-lg mx-auto">
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder={t('Email manzilingiz')}
              className="flex-1 bg-white/10 border border-white/20 rounded-full px-6 py-4 text-white placeholder-gray-400 focus:outline-none focus:border-brand-500 transition backdrop-blur-sm"
              required
            />
            <Button type="submit" variant="primary" size="lg">
              {t('Obuna')} <Send className="w-4 h-4" />
            </Button>
          </form>
        </AnimatedSection>
      </div>
    </section>
  );
};

export const InstagramFeed: React.FC = () => {
  const images = Array.from({ length: 8 }, (_, i) => `https://images.unsplash.com/photo-${1521572163474 + i * 10000}?w=400`);

  return (
    <section className="py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <AnimatedSection>
          <div className="text-center mb-12">
            <Instagram className="w-10 h-10 mx-auto mb-4 text-pink-500" />
            <h2 className="text-4xl md:text-5xl font-bold mb-4">@velora.uz</h2>
            <p className="text-gray-500">{t('Instagram\'da bizga obuna bo\'ling')}</p>
          </div>
        </AnimatedSection>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {images.map((img, idx) => (
            <AnimatedSection key={idx} delay={idx * 50}>
              <a href="#" className="group relative aspect-square rounded-2xl overflow-hidden">
                <img src={img} alt="" className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" />
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/50 transition-colors flex items-center justify-center">
                  <Instagram className="w-8 h-8 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
              </a>
            </AnimatedSection>
          ))}
        </div>
      </div>
    </section>
  );
};

// ============================================================
