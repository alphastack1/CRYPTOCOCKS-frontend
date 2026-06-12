"use client";

import { useState, useEffect } from "react";
import { X, CheckCircle, AlertCircle, Loader2 } from "lucide-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { TOAST_DURATION_MS } from "@/config/app-config";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export type ToastType = "success" | "error" | "info" | "loading";

export interface Toast {
  id: string;
  message: string;
  type: ToastType;
}

export function useToasts() {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const addToast = (message: string, type: ToastType = "info") => {
    const id = Math.random().toString(36).slice(2, 9);
    setToasts((prev) => [...prev, { id, message, type }]);
    if (type !== "loading") {
      setTimeout(() => {
        removeToast(id);
      }, TOAST_DURATION_MS);
    }
    return id;
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const updateToast = (id: string, message: string, type: ToastType) => {
    setToasts((prev) => prev.map((t) => (t.id === id ? { ...t, message, type } : t)));
    if (type !== "loading") {
      setTimeout(() => {
        removeToast(id);
      }, TOAST_DURATION_MS);
    }
  };

  return { toasts, addToast, removeToast, updateToast };
}

export function ToastContainer({ toasts, removeToast }: { toasts: Toast[]; removeToast: (id: string) => void }) {
  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 w-full max-w-xs">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={cn(
            "p-4 shadow-[4px_4px_0_0_#000] flex items-start gap-3 border-4 border-black animate-in slide-in-from-right",
            toast.type === "success" && "bg-[#0a2a0a] border-green-500 text-green-500",
            toast.type === "error" && "bg-[#2a0a0a] border-[var(--accent-red)] text-[var(--accent-red)]",
            toast.type === "loading" && "bg-[var(--bg-panel)] border-[var(--accent-gold)] text-[var(--accent-gold)]",
            toast.type === "info" && "bg-[var(--bg-panel)] border-[var(--text-secondary)] text-[var(--text-secondary)]"
          )}
        >
          {toast.type === "success" && <CheckCircle className="w-5 h-5 shrink-0" />}
          {toast.type === "error" && <AlertCircle className="w-5 h-5 shrink-0" />}
          {toast.type === "loading" && <Loader2 className="w-5 h-5 shrink-0 animate-spin" />}
          
          <p className="text-sm font-bold flex-1">{toast.message}</p>
          
          <button onClick={() => removeToast(toast.id)} className="shrink-0 opacity-50 hover:opacity-100">
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
