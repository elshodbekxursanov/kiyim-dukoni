import { LOCALE, ev, t } from '../i18n'
import React, { FormEvent, useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { api, ApiError } from '../api';
import { Button } from '../components/ui';
import { useAuth } from '../context/auth';
import { useUI } from '../context/index';

const input = 'w-full px-4 py-3 border border-gray-200 rounded-xl outline-none focus:border-brand-600 bg-white';

function strength(p: string) {
  let s = 0;
  if (p.length >= 8) s++;
  if (p.length >= 12) s++;
  if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++;
  if (/\d/.test(p) && /[^A-Za-z0-9]/.test(p)) s++;
  return s; // 0..4
}

const PasswordField: React.FC<{ value: string; onChange: (v: string) => void; placeholder?: string; autoComplete: string; meter?: boolean }> =
  ({ value, onChange, placeholder = t('Parol'), autoComplete, meter }) => {
    const [show, setShow] = useState(false);
    const st = strength(value);
    return (
      <div>
        <div className="relative">
          <input type={show ? 'text' : 'password'} className={input + ' pr-12'} value={value} placeholder={placeholder}
            onChange={e => onChange(e.target.value)} autoComplete={autoComplete} maxLength={128} required />
          <button type="button" onClick={() => setShow(!show)} aria-label={t('Parolni ko\'rsatish')}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">{show ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}</button>
        </div>
        {meter && value && (
          <div className="mt-2 flex gap-1" aria-hidden>
            {[1, 2, 3, 4].map(i => <div key={i} className={`h-1 flex-1 rounded ${i <= st ? ['', 'bg-red-400', 'bg-orange-400', 'bg-yellow-400', 'bg-green-500'][st] : 'bg-gray-200'}`} />)}
          </div>
        )}
      </div>
    );
  };

function fieldError(e: unknown): string {
  if (e instanceof ApiError) {
    const code = e.data?.code;
    if (e.data?.errors?.password || e.data?.errors?.new_password) return t("Parol juda oddiy yoki qisqa. Kamida 8 belgi, raqamdan iborat bo'lmasin.");
    if (code === 'invalid_credentials') return e.message.includes('Joriy') ? t("Joriy parol noto'g'ri") : t("Email yoki parol noto'g'ri");
    if (code === 'email_taken') return t('Bu email bilan hisob mavjud');
    if (code === 'locked') return t("Juda ko'p noto'g'ri urinish. Keyinroq qayta urinib ko'ring.");
    if (code === 'throttled' || e.status === 429) return t("So'rovlar juda ko'p. Birozdan so'ng urinib ko'ring.");
    return t('Xatolik yuz berdi');
  }
  return t("Server bilan aloqa yo'q. Qayta urinib ko'ring.");
}

export const AuthPage: React.FC<{ mode: 'login' | 'register' }> = ({ mode }) => {
  const { user, ready, login, register } = useAuth();
  const { addToast } = useUI();
  const navigate = useNavigate();
  const loc = useLocation();
  const next = (loc.state as any)?.from || '/account';
  const [f, setF] = useState({ first_name: '', email: '', phone: '', password: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { setErr(''); }, [mode]);

  if (ready && user) return <Navigate to={next} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setErr('');
    try {
      if (mode === 'login') await login({ email: f.email, password: f.password });
      else await register({ email: f.email, password: f.password, first_name: f.first_name, phone: f.phone });
      addToast({ type: 'success', message: mode === 'login' ? t('Xush kelibsiz!') : t('Hisob yaratildi!') });
      navigate(next, { replace: true });
    } catch (e2) {
      setErr(fieldError(e2));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-16">
      <form onSubmit={submit} className="w-full max-w-md space-y-4" noValidate={false}>
        <h1 className="text-3xl font-bold">{mode === 'login' ? t('Kirish') : t('Ro\'yxatdan o\'tish')}</h1>
        {mode === 'register' && (
          <>
            <input className={input} placeholder={t('Ismingiz')} value={f.first_name} onChange={e => setF({ ...f, first_name: e.target.value })} autoComplete="given-name" maxLength={100} required />
            <input className={input} placeholder={t('Telefon (ixtiyoriy)')} value={f.phone} onChange={e => setF({ ...f, phone: e.target.value })} autoComplete="tel" maxLength={20} />
          </>
        )}
        <input type="email" className={input} placeholder={t('Email')} value={f.email} onChange={e => setF({ ...f, email: e.target.value })} autoComplete="email" maxLength={160} required />
        <PasswordField value={f.password} onChange={v => setF({ ...f, password: v })} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} meter={mode === 'register'} />
        {mode === 'register' && <p className="text-xs text-gray-500">{t('Kamida 8 belgi. Oddiy yoki faqat raqamli parollar qabul qilinmaydi.')}</p>}
        {err && <p role="alert" className="text-sm text-red-600">{err}</p>}
        <Button type="submit" disabled={busy} className="w-full">{busy ? t('Kuting...') : mode === 'login' ? t('Kirish') : t('Hisob yaratish')}</Button>
        <p className="text-sm text-gray-500 text-center">
          {mode === 'login'
            ? <>{t('Hisobingiz yo\'qmi?')}<Link to="/register" state={loc.state} className="text-brand-600 font-medium">{t('Ro\'yxatdan o\'ting')}</Link></>
            : <>{t('Hisobingiz bormi?')}<Link to="/login" state={loc.state} className="text-brand-600 font-medium">{t('Kiring')}</Link></>}
        </p>
      </form>
    </div>
  );
};

export const AccountPage: React.FC = () => {
  const { user, ready, logout } = useAuth();
  const { addToast } = useUI();
  const navigate = useNavigate();
  const [pw, setPw] = useState({ current: '', next: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [orders, setOrders] = useState<any[] | null>(null);

  useEffect(() => { if (user) api('/orders/', { auth: true }).then(d => setOrders(d.results || d)).catch(() => setOrders([])); }, [user?.id]);

  if (!ready) return null;
  if (!user) return <Navigate to="/login" state={{ from: '/account' }} replace />;

  const change = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr('');
    try {
      await api('/auth/password/', { method: 'POST', auth: true, body: { current_password: pw.current, new_password: pw.next } });
      setPw({ current: '', next: '' });
      addToast({ type: 'success', message: t('Parol o\'zgartirildi. Boshqa qurilmalardan chiqarildingiz.') });
    } catch (e2: any) {
      const l = e2?.data?.error?.details?.new_password || e2?.data?.errors?.new_password;
      setErr(Array.isArray(l) ? l.join(' ') : fieldError(e2));
    } finally { setBusy(false); }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-16 space-y-10">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">{user.first_name || t('Hisob')}</h1>
          <p className="text-gray-500">{user.email}{user.phone ? ' · ' + user.phone : ''}</p>
        </div>
        <Button variant="outline" onClick={async () => { await logout(); navigate('/'); }}><LogOut className="w-4 h-4 mr-2 inline" />{t('Chiqish')}</Button>
      </div>

      <section>
        <h2 className="text-xl font-bold mb-4">{t('Buyurtmalarim')}</h2>
        {orders === null && <p className="text-gray-500">{t('Yuklanmoqda...')}</p>}
        {orders && orders.length === 0 && <p className="text-gray-500">{t('Hali buyurtmalar yo\'q.')}</p>}
        <div className="space-y-3">
          {orders?.map(o => (
            <div key={o.id} className="p-4 border border-gray-200 rounded-xl flex items-center justify-between">
              <div><p className="font-bold">{o.number}</p><p className="text-sm text-gray-500">{new Date(o.created_at).toLocaleDateString(LOCALE)}</p></div>
              <div className="text-right"><p className="font-bold">{Number(o.total).toLocaleString(LOCALE)} {t("so'm")}</p><p className="text-sm text-gray-500">{ev(o.status)}</p></div>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="text-xl font-bold mb-4 flex items-center gap-2"><ShieldCheck className="w-5 h-5" />{t('Parolni o\'zgartirish')}</h2>
        <form onSubmit={change} className="space-y-3 max-w-md">
          <PasswordField value={pw.current} onChange={v => setPw({ ...pw, current: v })} placeholder={t('Joriy parol')} autoComplete="current-password" />
          <PasswordField value={pw.next} onChange={v => setPw({ ...pw, next: v })} placeholder={t('Yangi parol')} autoComplete="new-password" meter />
          {err && <p role="alert" className="text-sm text-red-600">{err}</p>}
          <Button type="submit" disabled={busy}>{t('Saqlash')}</Button>
        </form>
      </section>
    </div>
  );
};
