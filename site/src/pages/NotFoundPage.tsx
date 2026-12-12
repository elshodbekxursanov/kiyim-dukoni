import { t } from '../i18n'
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/ui';

export const NotFoundPage: React.FC = () => {
  const navigate = useNavigate();
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="text-center">
        <h1 className="text-9xl font-bold gradient-text mb-4">404</h1>
        <h2 className="text-3xl font-bold mb-4">{t('Sahifa topilmadi')}</h2>
        <p className="text-gray-500 mb-8">{t('Siz qidirayotgan sahifa mavjud emas yoki ko\'chirilgan')}</p>
        <Button onClick={() => navigate('/')}>{t('Bosh sahifaga qaytish')}</Button>
      </div>
    </div>
  );
};

