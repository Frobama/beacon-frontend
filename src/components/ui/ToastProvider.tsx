'use client';

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AlertTriangle, CheckCircle, Info, X } from '@/components/icons';

export type ToastVariant = 'success' | 'error' | 'info' | 'warning';

export interface ToastOptions {
  title: string;
  description?: string;
  variant?: ToastVariant;
  duration?: number;
}

interface ToastItem extends ToastOptions {
  id: number;
}

interface ToastContextValue {
  toast: (options: ToastOptions) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast debe usarse dentro de ToastProvider');
  }
  return context;
}

const VARIANT_ICON: Record<ToastVariant, ReactNode> = {
  success: <CheckCircle />,
  error: <AlertTriangle />,
  warning: <AlertTriangle />,
  info: <Info />,
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(0);

  const remove = useCallback((id: number) => {
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  const toast = useCallback(
    (options: ToastOptions) => {
      const id = (nextId.current += 1);
      const item: ToastItem = {
        id,
        title: options.title,
        description: options.description,
        variant: options.variant ?? 'info',
        duration: options.duration ?? 4500,
      };
      setItems((current) => [...current, item]);
      if (item.duration && item.duration > 0) {
        window.setTimeout(() => remove(id), item.duration);
      }
    },
    [remove],
  );

  const value = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-viewport" role="region" aria-label="Notificaciones" aria-live="polite">
        {items.map((item) => (
          <div key={item.id} className={`toast toast-${item.variant ?? 'info'}`} role="status">
            <span className="toast-icon">{VARIANT_ICON[item.variant ?? 'info']}</span>
            <div className="toast-content">
              <p className="toast-title">{item.title}</p>
              {item.description && <p className="toast-desc">{item.description}</p>}
            </div>
            <button
              type="button"
              className="toast-close"
              onClick={() => remove(item.id)}
              aria-label="Cerrar notificación"
            >
              <X />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
