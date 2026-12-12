import { Product } from '../types/index';

/** Live catalog loaded from the Django API (see src/api.ts). Filled by setProducts() before the app renders. */
export const PRODUCTS: Product[] = [];

export const setProducts = (items: Product[]) => {
  PRODUCTS.length = 0;
  PRODUCTS.push(...items);
};
