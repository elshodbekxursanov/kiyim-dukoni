import React, { useState, useEffect, useRef, ReactNode } from 'react';
import { X, Star, AlertCircle, CheckCircle, XCircle } from 'lucide-react';
import { useUI } from '../context/index';

export const Button: React.FC<{
  children: ReactNode;
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  onClick?: () => void;
  disabled?: boolean;
  type?: 'button' | 'submit';
}> = ({ children, variant = 'primary', size = 'md', className = '', onClick, disabled, type = 'button' }) => {
  const variants = {
    primary: 'bg-brand-600 hover:bg-brand-700 text-white shadow-lg shadow-brand-500/30',
    secondary: 'bg-gray-900 hover:bg-gray-800 text-white',
    outline: 'border-2 border-gray-900 hover:bg-gray-900 hover:text-white text-gray-900',
    ghost: 'hover:bg-gray-100 text-gray-900'
  };
  const sizes = {
    sm: 'px-4 py-2 text-sm',
    md: 'px-6 py-3 text-base',
    lg: 'px-8 py-4 text-lg'
  };

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 rounded-full font-medium transition-all duration-300 transform hover:scale-105 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 ${variants[variant]} ${sizes[size]} ${className}`}
    >
      {children}
    </button>
  );
};

export const Badge: React.FC<{ children: ReactNode; variant?: 'default' | 'new' | 'sale' | 'bestseller'; className?: string }> = ({ children, variant = 'default', className = '' }) => {
  const variants = {
    default: 'bg-gray-100 text-gray-800',
    new: 'bg-green-100 text-green-800',
    sale: 'bg-red-100 text-red-800',
    bestseller: 'bg-yellow-100 text-yellow-800'
  };
  return (
    <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide ${variants[variant]} ${className}`}>
      {children}
    </span>
  );
};

export const Rating: React.FC<{ value: number; size?: 'sm' | 'md' | 'lg' }> = ({ value, size = 'md' }) => {
  const sizes = { sm: 'w-3 h-3', md: 'w-4 h-4', lg: 'w-5 h-5' };
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map(i => (
        <Star key={i} className={`${sizes[size]} ${i <= Math.round(value) ? 'fill-yellow-400 text-yellow-400' : 'text-gray-300'}`} />
      ))}
    </div>
  );
};

export const Loader: React.FC<{ fullScreen?: boolean }> = ({ fullScreen = false }) => (
  <div className={fullScreen ? 'fixed inset-0 flex items-center justify-center bg-white z-50' : 'flex items-center justify-center py-20'}>
    <div className="relative">
      <div className="w-16 h-16 border-4 border-brand-200 rounded-full animate-spin"></div>
      <div className="absolute top-0 left-0 w-16 h-16 border-4 border-brand-600 border-t-transparent rounded-full animate-spin"></div>
    </div>
  </div>
);

export const Skeleton: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`bg-gray-200 rounded animate-pulse ${className}`}></div>
);

export const ToastContainer: React.FC = () => {
  const { toasts, removeToast } = useUI();
  const icons = {
    success: <CheckCircle className="w-5 h-5 text-green-500" />,
    error: <XCircle className="w-5 h-5 text-red-500" />,
    info: <AlertCircle className="w-5 h-5 text-blue-500" />,
    warning: <AlertCircle className="w-5 h-5 text-yellow-500" />
  };

  return (
    <div className="fixed top-20 right-4 z-[100] space-y-2">
      {toasts.map(toast => (
        <div key={toast.id} className="flex items-center gap-3 bg-white rounded-xl shadow-2xl p-4 min-w-[300px] animate-slide-down border border-gray-100">
          {icons[toast.type]}
          <p className="flex-1 text-sm font-medium">{toast.message}</p>
          <button onClick={() => removeToast(toast.id)} className="text-gray-400 hover:text-gray-600">
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
};

export const AnimatedSection: React.FC<{ children: ReactNode; className?: string; delay?: number }> = ({ children, className = '', delay = 0 }) => {
  const [isVisible, setIsVisible] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setIsVisible(true);
    }, { threshold: 0.1 });
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`transition-all duration-1000 ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'} ${className}`}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </div>
  );
};

export const Marquee: React.FC<{ children: ReactNode; className?: string }> = ({ children, className = '' }) => (
  <div className={`overflow-hidden ${className}`}>
    <div className="flex animate-marquee whitespace-nowrap">
      {children}{children}
    </div>
  </div>
);

// ============================================================
