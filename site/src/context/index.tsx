import { api } from '../api';
import React, { useState, useEffect, useRef, createContext, useContext, useMemo, useCallback, ReactNode } from 'react';
import { CartItem, Product, ProductColor, ProductSize, Toast } from '../types/index';

export interface CartContextType {
  items: CartItem[];
  addToCart: (product: Product, color: ProductColor, size: ProductSize, quantity: number) => void;
  removeFromCart: (itemId: string) => void;
  updateQuantity: (itemId: string, quantity: number) => void;
  clearCart: () => void;
  totalItems: number;
  totalPrice: number;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
}

export const CartContext = createContext<CartContextType | undefined>(undefined);

export interface WishlistContextType {
  items: Product[];
  addToWishlist: (product: Product) => void;
  removeFromWishlist: (productId: number) => void;
  isInWishlist: (productId: number) => boolean;
  isWishlistOpen: boolean;
  setIsWishlistOpen: (open: boolean) => void;
}

export const WishlistContext = createContext<WishlistContextType | undefined>(undefined);

export interface ThemeContextType {
  theme: 'light' | 'dark';
  toggleTheme: () => void;
}

export const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export interface UIContextType {
  isSearchOpen: boolean;
  setIsSearchOpen: (open: boolean) => void;
  isMobileMenuOpen: boolean;
  setIsMobileMenuOpen: (open: boolean) => void;
  toasts: Toast[];
  addToast: (toast: Omit<Toast, 'id'>) => void;
  removeToast: (id: string) => void;
}

export const UIContext = createContext<UIContextType | undefined>(undefined);

// ============================================================
// HOOKS
// ============================================================
export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used within CartProvider');
  return context;
};

export const useWishlist = () => {
  const context = useContext(WishlistContext);
  if (!context) throw new Error('useWishlist must be used within WishlistProvider');
  return context;
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used within ThemeProvider');
  return context;
};

export const useUI = () => {
  const context = useContext(UIContext);
  if (!context) throw new Error('useUI must be used within UIProvider');
  return context;
};

export const useLocalStorage = <T,>(key: string, initialValue: T) => {
  const [storedValue, setStoredValue] = useState<T>(() => {
    try {
      const item = window.localStorage.getItem(key);
      return item ? JSON.parse(item) : initialValue;
    } catch { return initialValue; }
  });

  const setValue = (value: T | ((val: T) => T)) => {
    try {
      const valueToStore = value instanceof Function ? value(storedValue) : value;
      setStoredValue(valueToStore);
      window.localStorage.setItem(key, JSON.stringify(valueToStore));
    } catch (error) { console.error(error); }
  };

  return [storedValue, setValue] as const;
};

export const useCountUp = (end: number, duration: number = 2000) => {
  const [count, setCount] = useState(0);
  const [isVisible, setIsVisible] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setIsVisible(true);
    }, { threshold: 0.1 });
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isVisible) return;
    let startTime: number;
    const animate = (timestamp: number) => {
      if (!startTime) startTime = timestamp;
      const progress = Math.min((timestamp - startTime) / duration, 1);
      setCount(Math.floor(progress * end));
      if (progress < 1) requestAnimationFrame(animate);
    };
    requestAnimationFrame(animate);
  }, [isVisible, end, duration]);

  return { count, ref };
};

// ============================================================
// PROVIDERS
// ============================================================
export const CartProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [items, setItems] = useLocalStorage<CartItem[]>('velora-cart', []);
  const [isCartOpen, setIsCartOpen] = useState(false);

  const addToCart = useCallback((product: Product, color: ProductColor, size: ProductSize, quantity: number) => {
    const itemId = `${product.id}-${color.name}-${size.name}`;
    setItems((prev: CartItem[]) => {
      const existing = prev.find(item => item.id === itemId);
      if (existing) return prev.map(item => item.id === itemId ? { ...item, quantity: item.quantity + quantity } : item);
      return [...prev, { id: itemId, product, quantity, selectedColor: color, selectedSize: size }];
    });
    setIsCartOpen(true);
  }, [setItems]);

  const removeFromCart = useCallback((itemId: string) => {
    setItems((prev: CartItem[]) => prev.filter(item => item.id !== itemId));
  }, [setItems]);

  const updateQuantity = useCallback((itemId: string, quantity: number) => {
    if (quantity <= 0) { removeFromCart(itemId); return; }
    setItems((prev: CartItem[]) => prev.map(item => item.id === itemId ? { ...item, quantity } : item));
  }, [setItems, removeFromCart]);

  const clearCart = useCallback(() => setItems([]), [setItems]);

  const totalItems = useMemo(() => items.reduce((sum, item) => sum + item.quantity, 0), [items]);
  const totalPrice = useMemo(() => items.reduce((sum, item) => sum + item.product.price * item.quantity, 0), [items]);

  const value = useMemo(() => ({
    items, addToCart, removeFromCart, updateQuantity, clearCart,
    totalItems, totalPrice, isCartOpen, setIsCartOpen
  }), [items, addToCart, removeFromCart, updateQuantity, clearCart, totalItems, totalPrice, isCartOpen]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
};

export const WishlistProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [items, setItems] = useLocalStorage<Product[]>('velora-wishlist', []);
  const [isWishlistOpen, setIsWishlistOpen] = useState(false);

  const addToWishlist = useCallback((product: Product) => {
    setItems((prev: Product[]) => prev.find(p => p.id === product.id) ? prev : [...prev, product]);
    api('/wishlist/', { method: 'POST', auth: true, body: { product: product.id } }).catch(() => {});
  }, [setItems]);

  const removeFromWishlist = useCallback((productId: number) => {
    setItems((prev: Product[]) => prev.filter(p => p.id !== productId));
    api(`/wishlist/${productId}/`, { method: 'DELETE', auth: true }).catch(() => {});
  }, [setItems]);

  const isInWishlist = useCallback((productId: number) => items.some(p => p.id === productId), [items]);

  const value = useMemo(() => ({
    items, addToWishlist, removeFromWishlist, isInWishlist, isWishlistOpen, setIsWishlistOpen
  }), [items, addToWishlist, removeFromWishlist, isInWishlist, isWishlistOpen]);

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
};

export const ThemeProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [theme, setTheme] = useLocalStorage<'light' | 'dark'>('velora-theme', 'light');
  const toggleTheme = useCallback(() => setTheme(prev => prev === 'light' ? 'dark' : 'light'), [setTheme]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  return <ThemeContext.Provider value={{ theme, toggleTheme }}>{children}</ThemeContext.Provider>;
};

export const UIProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const addToast = useCallback((toast: Omit<Toast, 'id'>) => {
    const id = Math.random().toString(36).substring(7);
    setToasts(prev => [...prev, { ...toast, id }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3000);
  }, []);

  const removeToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  return (
    <UIContext.Provider value={{ isSearchOpen, setIsSearchOpen, isMobileMenuOpen, setIsMobileMenuOpen, toasts, addToast, removeToast }}>
      {children}
    </UIContext.Provider>
  );
};

