"use client";

import { createContext, useContext, ReactNode, useState, useCallback } from "react";
import { TOAST_DURATION_MS } from "@/config/app-config";
import { ToastContainer, Toast, ToastType } from "./Toast";

interface ToastContextType {
  toast: (message: string, type?: ToastType) => string;
  removeToast: (id: string) => void;
  updateToast: (id: string, message: string, type: ToastType) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback((message: string, type: ToastType = "info") => {
    const id = Math.random().toString(36).slice(2, 9);
    setToasts((prev) => [...prev, { id, message, type }]);
    if (type !== "loading") {
      setTimeout(() => {
        removeToast(id);
      }, TOAST_DURATION_MS);
    }
    return id;
  }, [removeToast]);

  const updateToast = useCallback((id: string, message: string, type: ToastType) => {
    setToasts((prev) => prev.map((t) => (t.id === id ? { ...t, message, type } : t)));
    if (type !== "loading") {
      setTimeout(() => {
        removeToast(id);
      }, TOAST_DURATION_MS);
    }
  }, [removeToast]);

  return (
    <ToastContext.Provider value={{ toast, removeToast, updateToast }}>
      {children}
      <ToastContainer toasts={toasts} removeToast={removeToast} />
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (context === undefined) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return context;
}
