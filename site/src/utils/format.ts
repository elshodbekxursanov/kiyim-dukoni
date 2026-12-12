import React from 'react';
import { LOCALE, t } from '../i18n';

export const formatPrice = (price: number): string => {
  return new Intl.NumberFormat(LOCALE).format(price) + ' ' + t("so'm");
};

export const formatNumber = (num: number): string => {
  return new Intl.NumberFormat(LOCALE).format(num);
};

export const cn = (...classes: (string | undefined | null | false)[]) => {
  return classes.filter(Boolean).join(' ');
};
