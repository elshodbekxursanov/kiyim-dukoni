import { t } from '../i18n'
import React from 'react';
import { Category } from '../types/index';

export const CATEGORIES: Category[] = [
  { id: 1, name: t('Erkaklar'), slug: "erkaklar", image: "/media/seed/men.jpg?v=3", productCount: 0, subcategories: [], description: t('Erkaklar uchun premium kiyimlar') },
  { id: 2, name: t('Ayollar'), slug: "ayollar", image: "/media/seed/women.jpg?v=3", productCount: 0, subcategories: [], description: t('Ayollar uchun zamonaviy kolleksiya') },
];
