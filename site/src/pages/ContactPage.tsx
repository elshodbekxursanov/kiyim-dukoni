import { t } from '../i18n'
import React, { useState, FormEvent } from 'react';
import { Clock, MapPin, Phone, Mail, Send } from 'lucide-react';
import { AnimatedSection, Button } from '../components/ui';
import { useUI } from '../context/index';
import { api } from '../api';

export const ContactPage: React.FC = () => {
  const { addToast } = useUI();
  const [form, setForm] = useState({ name: '', email: '', message: '' });
  const [sending, setSending] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (sending) return;
    setSending(true);
    try {
      await api('/contact/', { method: 'POST', body: form });
      addToast({ type: 'success', message: t('Xabaringiz yuborildi! Tez orada javob beramiz.') });
      setForm({ name: '', email: '', message: '' });
    } catch (err: any) {
      addToast({ type: 'error', message: err?.message || t('Yuborib bo\'lmadi') });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <h1 className="text-5xl font-bold mb-4">{t('Biz bilan bog\'laning')}</h1>
          <p className="text-gray-500">{t('Savollaringiz bormi? Biz doimo yordam berishga tayyormiz')}</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
          <div className="space-y-6">
            {[
              { icon: <MapPin className="w-6 h-6" />, title: t('Manzil'), text: t('Toshkent sh., Chilonzor tumani, 12-mavze') },
              { icon: <Phone className="w-6 h-6" />, title: t('Telefon'), text: "+998 90 123 45 67" },
              { icon: <Mail className="w-6 h-6" />, title: t('Email'), text: "info@velora.uz" },
              { icon: <Clock className="w-6 h-6" />, title: t('Ish vaqti'), text: t('Dushanba - Yakshanba: 9:00 - 21:00') }
            ].map((item, i) => (
              <AnimatedSection key={i} delay={i * 100}>
                <div className="flex gap-4 p-6 bg-white rounded-2xl shadow-sm hover:shadow-lg transition">
                  <div className="w-12 h-12 gradient-bg rounded-xl flex items-center justify-center text-white flex-shrink-0">
                    {item.icon}
                  </div>
                  <div>
                    <h3 className="font-bold mb-1">{item.title}</h3>
                    <p className="text-gray-600">{item.text}</p>
                  </div>
                </div>
              </AnimatedSection>
            ))}
          </div>

          <AnimatedSection delay={200}>
            <form onSubmit={handleSubmit} className="bg-white rounded-2xl p-8 shadow-sm">
              <h2 className="text-2xl font-bold mb-6">{t('Xabar yuborish')}</h2>
              <div className="space-y-4">
                <input
                  type="text"
                  placeholder={t('Ismingiz')}
                  value={form.name}
                  onChange={e => setForm({ ...form, name: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none focus:border-brand-600"
                  required
                />
                <input
                  type="email"
                  placeholder={t('Email')}
                  value={form.email}
                  onChange={e => setForm({ ...form, email: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none focus:border-brand-600"
                  required
                />
                <textarea
                  placeholder={t('Xabaringiz')}
                  value={form.message}
                  onChange={e => setForm({ ...form, message: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none focus:border-brand-600 resize-none"
                  rows={5}
                  required
                />
                <Button type="submit" variant="primary" size="lg" className="w-full">{t('Yuborish')}<Send className="w-5 h-5" />
                </Button>
              </div>
            </form>
          </AnimatedSection>
        </div>
      </div>
    </div>
  );
};

