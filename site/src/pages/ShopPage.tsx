import { colorLabel, t } from '../i18n'
import React, { useState, useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Filter, Grid3x3, List, Package } from 'lucide-react';
import { ProductCard } from '../components/home';
import { PRODUCTS } from '../data/products';
import { formatPrice } from '../utils/format';

export const ShopPage: React.FC = () => {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const category = params.get('category');
  const filter = params.get('filter');

  const [sortBy, setSortBy] = useState('popular');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [showFilters, setShowFilters] = useState(false);
  const [priceRange, setPriceRange] = useState<[number, number]>([0, 2000000]);
  const [selectedColors, setSelectedColors] = useState<string[]>([]);
  const [selectedSizes, setSelectedSizes] = useState<string[]>([]);

  const filteredProducts = useMemo(() => {
    let result = [...PRODUCTS];

    if (category) {
      result = result.filter(p => p.category.toLowerCase() === category.toLowerCase() || p.category.toLowerCase().includes(category));
    }

    if (filter === 'new') result = result.filter(p => p.isNew);
    if (filter === 'sale') result = result.filter(p => p.isSale);
    if (filter === 'bestseller') result = result.filter(p => p.isBestSeller);
    if (filter === 'premium') result = result.filter(p => p.price > 1000000);

    result = result.filter(p => p.price >= priceRange[0] && p.price <= priceRange[1]);

    if (selectedColors.length > 0) {
      result = result.filter(p => p.colors.some(c => selectedColors.includes(c.name)));
    }

    if (selectedSizes.length > 0) {
      result = result.filter(p => p.sizes.some(s => selectedSizes.includes(s.name)));
    }

    switch (sortBy) {
      case 'price-low': result.sort((a, b) => a.price - b.price); break;
      case 'price-high': result.sort((a, b) => b.price - a.price); break;
      case 'rating': result.sort((a, b) => b.rating - a.rating); break;
      case 'newest': result.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()); break;
    }

    return result;
  }, [category, filter, sortBy, priceRange, selectedColors, selectedSizes]);

  const allColors = useMemo(() => {
    const colors = new Set<string>();
    PRODUCTS.forEach(p => p.colors.forEach(c => colors.add(c.name)));
    return Array.from(colors);
  }, []);

  const allSizes = useMemo(() => {
    const sizes = new Set<string>();
    PRODUCTS.forEach(p => p.sizes.forEach(s => sizes.add(s.name)));
    return Array.from(sizes);
  }, []);

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <h1 className="text-4xl md:text-5xl font-bold mb-2">
            {category ? (category.toLowerCase() === 'erkaklar' ? t('Erkaklar') : category.toLowerCase() === 'ayollar' ? t('Ayollar') : category.charAt(0).toUpperCase() + category.slice(1)) : filter === 'new' ? t('Yangiliklar') : filter === 'sale' ? t('Chegirmalar') : t('Barcha mahsulotlar')}
          </h1>
          <p className="text-gray-500">{filteredProducts.length} {t('ta mahsulot topildi')}</p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col lg:flex-row gap-8">
          {/* Filters Sidebar */}
          <aside className={`lg:w-64 ${showFilters ? 'block' : 'hidden lg:block'}`}>
            <div className="bg-white rounded-2xl p-6 shadow-sm sticky top-24">
              <h3 className="font-bold text-lg mb-4 flex items-center gap-2">
                <Filter className="w-5 h-5" /> {t('Filtrlar')}
              </h3>

              {/* Price Range */}
              <div className="mb-6">
                <h4 className="font-semibold mb-3 text-sm uppercase tracking-wider">{t('Narx')}</h4>
                <input
                  type="range"
                  min="0"
                  max="2000000"
                  step="50000"
                  value={priceRange[1]}
                  onChange={e => setPriceRange([priceRange[0], parseInt(e.target.value)])}
                  className="w-full accent-brand-600"
                />
                <div className="flex justify-between text-sm text-gray-600 mt-2">
                  <span>{formatPrice(priceRange[0])}</span>
                  <span>{formatPrice(priceRange[1])}</span>
                </div>
              </div>

              {/* Colors */}
              <div className="mb-6">
                <h4 className="font-semibold mb-3 text-sm uppercase tracking-wider">{t('Rang')}</h4>
                <div className="flex flex-wrap gap-2">
                  {allColors.map(color => (
                    <button
                      key={color}
                      onClick={() => setSelectedColors(prev => prev.includes(color) ? prev.filter(c => c !== color) : [...prev, color])}
                      className={`px-3 py-1 rounded-full text-xs border transition ${selectedColors.includes(color) ? 'bg-brand-600 text-white border-brand-600' : 'bg-white border-gray-300 hover:border-brand-600'}`}
                    >
                      {colorLabel(color)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Sizes */}
              <div className="mb-6">
                <h4 className="font-semibold mb-3 text-sm uppercase tracking-wider">{t('O\'lcham')}</h4>
                <div className="flex flex-wrap gap-2">
                  {allSizes.map(size => (
                    <button
                      key={size}
                      onClick={() => setSelectedSizes(prev => prev.includes(size) ? prev.filter(s => s !== size) : [...prev, size])}
                      className={`w-12 h-12 rounded-lg border text-sm font-medium transition ${selectedSizes.includes(size) ? 'bg-brand-600 text-white border-brand-600' : 'bg-white border-gray-300 hover:border-brand-600'}`}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>

              {/* Quick Filters */}
              <div>
                <h4 className="font-semibold mb-3 text-sm uppercase tracking-wider">{t('Tezkor')}</h4>
                <div className="space-y-2">
                  {[
                    { label: t('Yangiliklar'), value: 'new' },
                    { label: t('Chegirmalar'), value: 'sale' },
                    { label: t('Bestseller'), value: 'bestseller' }
                  ].map(f => (
                    <Link
                      key={f.value}
                      to={`/shop?filter=${f.value}`}
                      className={`block px-4 py-2 rounded-lg text-sm transition ${filter === f.value ? 'bg-brand-600 text-white' : 'bg-gray-50 hover:bg-gray-100'}`}
                    >
                      {f.label}
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </aside>

          {/* Products */}
          <div className="flex-1">
            <div className="flex items-center justify-between mb-6 bg-white rounded-2xl p-4 shadow-sm">
              <button onClick={() => setShowFilters(!showFilters)} className="lg:hidden flex items-center gap-2 font-medium">
                <Filter className="w-4 h-4" /> {t('Filtrlar')}
              </button>

              <div className="flex items-center gap-4">
                <select
                  value={sortBy}
                  onChange={e => setSortBy(e.target.value)}
                  className="bg-gray-50 rounded-lg px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-brand-500"
                >
                  <option value="popular">{t('Ommabop')}</option>
                  <option value="newest">{t('Yangi')}</option>
                  <option value="price-low">{t('Narx: Arzon')}</option>
                  <option value="price-high">{t('Narx: Qimmat')}</option>
                  <option value="rating">{t('Reyting')}</option>
                </select>

                <div className="hidden md:flex border rounded-lg overflow-hidden">
                  <button onClick={() => setViewMode('grid')} className={`p-2 ${viewMode === 'grid' ? 'bg-brand-600 text-white' : 'bg-white'}`}>
                    <Grid3x3 className="w-4 h-4" />
                  </button>
                  <button onClick={() => setViewMode('list')} className={`p-2 ${viewMode === 'list' ? 'bg-brand-600 text-white' : 'bg-white'}`}>
                    <List className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {filteredProducts.length === 0 ? (
              <div className="text-center py-20 bg-white rounded-2xl">
                <Package className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                <p className="text-gray-500">{t('Mahsulot topilmadi')}</p>
              </div>
            ) : (
              <div className={viewMode === 'grid' ? 'grid grid-cols-2 md:grid-cols-3 gap-4 md:gap-6' : 'space-y-4'}>
                {filteredProducts.map((product, idx) => (
                  <ProductCard key={product.id} product={product} index={idx} />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

