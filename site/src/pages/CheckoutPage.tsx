import { colorLabel, t } from '../i18n'
import React, { useState, FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShoppingBag, ArrowRight, MapPin, User, CreditCard, Smartphone, DollarSign } from 'lucide-react';
import { Button } from '../components/ui';
import { useCart, useUI } from '../context/index';
import { formatPrice } from '../utils/format';
import { api } from '../api';
import { MapPicker, Point } from '../components/MapPicker';

export const CheckoutPage: React.FC = () => {
  const { items, totalPrice, clearCart } = useCart();
  const { addToast } = useUI();
  const navigate = useNavigate();
  const [point, setPoint] = useState<Point | null>(null);
  const [formData, setFormData] = useState({
    name: '', phone: '', address: '', city: t('Toshkent'), payment: 'cash', comment: ''
  });

  const [busy, setBusy] = useState(false);
  const [idemKey] = useState(() => 'web-' + Math.random().toString(36).slice(2) + Date.now());

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!point) { addToast({ type: 'error', message: t('Xaritada yetkazib berish joyini belgilang') }); return; }
    setBusy(true);
    try {
      // 1) mirror the browser cart into the server cart (server re-prices everything)
      await api('/cart/', { method: 'DELETE', auth: true });
      for (const it of items) {
        const v = it.product.variants?.find(x => x.color === it.selectedColor.name && x.size === it.selectedSize.name);
        if (!v) throw new Error(`${it.product.title}: ${t('variant topilmadi')}`);
        await api('/cart/items/', { method: 'POST', auth: true, body: { variant: v.id, quantity: it.quantity } });
      }
      // 2) create the order
      const order = await api('/orders/', {
        method: 'POST', auth: true, headers: { 'Idempotency-Key': idemKey },
        body: {
          delivery_type: 'COURIER', payment_method: formData.payment, contact_name: formData.name,
          contact_phone: formData.phone, comment: formData.comment,
          address: { city: formData.city, street: formData.address, lat: point?.lat, lng: point?.lng },
        },
      });
      // 3) online payment
      if (formData.payment !== 'cash') {
        const pay = await api('/payments/initiate/', { method: 'POST', auth: true, body: { order: order.id } });
        if (pay.mock) await api('/payments/mock-confirm/', { method: 'POST', auth: true, body: { order: order.id } });
        else if (pay.pay_url) { clearCart(); window.location.href = pay.pay_url; return; }
      }
      addToast({ type: 'success', message: `${t('Buyurtma')} ${order.order_number} ${t('qabul qilindi! Tez orada siz bilan bog\'lanamiz.')}` });
      clearCart();
      setTimeout(() => navigate('/'), 2500);
    } catch (err: any) {
      addToast({ type: 'error', message: err?.message || t('Buyurtmani yuborib bo\'lmadi') });
    } finally {
      setBusy(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <ShoppingBag className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h2 className="text-2xl font-bold mb-2">{t('Savatcha bo\'sh')}</h2>
          <Button onClick={() => navigate('/shop')}>{t('Do\'konga qaytish')}</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <h1 className="text-4xl font-bold mb-8">{t('Buyurtmani rasmiylashtirish')}</h1>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white rounded-2xl p-6 shadow-sm">
              <h2 className="text-xl font-bold mb-4 flex items-center gap-2"><User className="w-5 h-5" />{t('Shaxsiy ma\'lumotlar')}</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <input
                  type="text"
                  placeholder={t('Ism Familiya')}
                  value={formData.name}
                  onChange={e => setFormData({ ...formData, name: e.target.value })}
                  className="px-4 py-3 border border-gray-200 rounded-xl outline-none focus:border-brand-600 transition"
                  required
                />
                <input
                  type="tel"
                  placeholder="+998 __ ___ __ __"
                  value={formData.phone}
                  onChange={e => setFormData({ ...formData, phone: e.target.value })}
                  className="px-4 py-3 border border-gray-200 rounded-xl outline-none focus:border-brand-600 transition"
                  required
                />
              </div>
            </div>

            <div className="bg-white rounded-2xl p-6 shadow-sm">
              <h2 className="text-xl font-bold mb-4 flex items-center gap-2"><MapPin className="w-5 h-5" />{t('Yetkazib berish')}</h2>
              <div className="space-y-4">
                <select
                  value={formData.city}
                  onChange={e => setFormData({ ...formData, city: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none focus:border-brand-600"
                >
                  {[t('Toshkent'), t('Samarqand'), t('Buxoro'), t('Farg\'ona'), t('Andijon'), t('Namangan'), t('Xorazm')].map(c => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
                <MapPicker city={formData.city} value={point} onChange={setPoint} />
                <input
                  type="text"
                  placeholder={t('Manzil')}
                  value={formData.address}
                  onChange={e => setFormData({ ...formData, address: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none focus:border-brand-600"
                  required
                />
                <textarea
                  placeholder={t('Izoh (ixtiyoriy)')}
                  value={formData.comment}
                  onChange={e => setFormData({ ...formData, comment: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none focus:border-brand-600 resize-none"
                  rows={3}
                />
              </div>
            </div>

            <div className="bg-white rounded-2xl p-6 shadow-sm">
              <h2 className="text-xl font-bold mb-4 flex items-center gap-2"><CreditCard className="w-5 h-5" />{t('To\'lov usuli')}</h2>
              <div className="space-y-3">
                {[
                  { id: 'cash', label: t('Naqd pul'), icon: <DollarSign className="w-5 h-5" /> },
                  { id: 'click', label: t('Click'), icon: <CreditCard className="w-5 h-5" /> },
                  { id: 'payme', label: t('Payme'), icon: <Smartphone className="w-5 h-5" /> }
                ].map(p => (
                  <label key={p.id} className={`flex items-center gap-3 p-4 border-2 rounded-xl cursor-pointer transition ${formData.payment === p.id ? 'border-brand-600 bg-brand-50' : 'border-gray-200 hover:border-gray-300'}`}>
                    <input
                      type="radio"
                      name="payment"
                      value={p.id}
                      checked={formData.payment === p.id}
                      onChange={e => setFormData({ ...formData, payment: e.target.value })}
                      className="accent-brand-600"
                    />
                    <span className="text-brand-600">{p.icon}</span>
                    <span className="font-medium">{p.label}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>

          <div>
            <div className="bg-white rounded-2xl p-6 shadow-sm sticky top-24">
              <h2 className="text-xl font-bold mb-4">{t('Buyurtma')}</h2>
              <div className="space-y-3 mb-6 max-h-64 overflow-y-auto">
                {items.map(item => (
                  <div key={item.id} className="flex gap-3">
                    <img src={item.product.image} alt="" className="w-16 h-16 rounded-lg object-cover" />
                    <div className="flex-1">
                      <p className="text-sm font-medium line-clamp-1">{item.product.title}</p>
                      <p className="text-xs text-gray-500">{colorLabel(item.selectedColor.name)} / {item.selectedSize.name} × {item.quantity}</p>
                      <p className="text-sm font-bold text-brand-600">{formatPrice(item.product.price * item.quantity)}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="space-y-2 pb-4 border-b">
                <div className="flex justify-between text-sm">
                  <span>{t('Mahsulotlar:')}</span>
                  <span>{formatPrice(totalPrice)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span>{t('Yetkazish:')}</span>
                  <span className="text-green-600">{t('Bepul')}</span>
                </div>
              </div>
              <div className="flex justify-between text-xl font-bold pt-4 mb-6">
                <span>{t('Jami:')}</span>
                <span className="text-brand-600">{formatPrice(totalPrice)}</span>
              </div>
              <Button type="submit" variant="primary" size="lg" className="w-full">
                {busy ? t('Kuting...') : t('Buyurtma berish')} <ArrowRight className="w-5 h-5" />
              </Button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

