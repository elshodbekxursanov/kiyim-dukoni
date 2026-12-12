import React from 'react';

export interface Product {
  id: number;
  title: string;
  slug: string;
  price: number;
  originalPrice?: number;
  category: string;
  subcategory: string;
  image: string;
  images: string[];
  colors: ProductColor[];
  sizes: ProductSize[];
  description: string;
  shortDescription?: string;
  features: string[];
  rating: number;
  reviews: number;
  inStock: boolean;
  stockCount?: number;
  isNew?: boolean;
  isBestSeller?: boolean;
  isSale?: boolean;
  isFeatured?: boolean;
  discount?: number;
  tags: string[];
  brand: string;
  material: string;
  careInstructions: string[];
  sku: string;
  weight?: string;
  createdAt: string;
  variants?: { id: number; color: string; color_hex: string; size: string; price: string; available: number }[];
}

export interface ProductColor { name: string; hex: string; image?: string; }
export interface ProductSize { name: string; available: boolean; }

export interface CartItem {
  id: string;
  product: Product;
  quantity: number;
  selectedColor: ProductColor;
  selectedSize: ProductSize;
}

export interface Review {
  id: number;
  productId: number;
  userName: string;
  userAvatar: string;
  rating: number;
  date: string;
  title: string;
  comment: string;
  helpful: number;
  verified: boolean;
  size?: string;
  color?: string;
}

export interface Testimonial {
  id: number;
  name: string;
  avatar: string;
  role: string;
  content: string;
  rating: number;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  image: string;
  productCount: number;
  subcategories: string[];
  description?: string;
}

export interface Collection {
  id: number;
  name: string;
  slug: string;
  image: string;
  description: string;
  productCount: number;
  season?: string;
}

export interface Toast {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  message: string;
}

