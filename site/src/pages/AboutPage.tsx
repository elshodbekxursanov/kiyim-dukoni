import { t } from '../i18n'
import React from 'react';
import { AnimatedSection } from '../components/ui';

export const AboutPage: React.FC = () => (
  <div className="min-h-screen">
    <div className="relative h-96 overflow-hidden">
      <img src="https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1600" alt="" className="w-full h-full object-cover" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-black/30 flex items-center justify-center">
        <div className="text-center text-white">
          <h1 className="text-5xl md:text-6xl font-bold mb-4">{t('Biz haqimizda')}</h1>
          <p className="text-xl text-gray-200">{t('VELORA — sifat va uslub uyg\'unligi')}</p>
        </div>
      </div>
    </div>

    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
      <AnimatedSection>
        <div className="prose prose-lg max-w-none">
          <h2 className="text-3xl font-bold mb-6">{t('Bizning hikoyamiz')}</h2>
          <p className="text-gray-700 mb-4">{t('VELORA 2016-yilda Toshkent shahrida tashkil etilgan. Bizning maqsadimiz — O\'zbekiston aholisiga jahon standartlariga mos keladigan yuqori sifatli va zamonaviy kiyimlarni taqdim etish.')}</p>
          <p className="text-gray-700 mb-4">{t('Bugungi kunda biz 50 000 dan ortiq mamnun mijozlarga xizmat ko\'rsatamiz va O\'zbekistonning 45 ta shahriga yetkazib beramiz.')}</p>
          <p className="text-gray-700">{t('Bizning jamoamiz — 200 dan ortiq professional mutaxassislardan iborat bo\'lib, har bir mijozga individual yondashuv va yuqori sifatli xizmat ko\'rsatishga intiladi.')}</p>
        </div>
      </AnimatedSection>
    </div>
  </div>
);

