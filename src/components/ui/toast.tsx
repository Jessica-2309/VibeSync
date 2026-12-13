"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, CircleAlert, X } from "lucide-react";
import { Button } from "@/components/ui/button";

type ToastMessage = {
  id: number;
  message: string;
  tone: "success" | "error";
};

export function useToast() {
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nextId = useRef(0);

  const notify = useCallback((message: string, tone: ToastMessage["tone"] = "success") => {
    if (timeout.current) clearTimeout(timeout.current);
    const id = ++nextId.current;
    setToast({ id, message, tone });
    timeout.current = setTimeout(() => setToast(null), 4200);
  }, []);

  const dismiss = useCallback(() => {
    if (timeout.current) clearTimeout(timeout.current);
    timeout.current = null;
    setToast(null);
  }, []);

  useEffect(
    () => () => {
      if (timeout.current) clearTimeout(timeout.current);
    },
    [],
  );

  return { toast, notify, dismiss };
}

export function ToastViewport({
  toast,
  onDismiss,
}: {
  toast: ToastMessage | null;
  onDismiss: () => void;
}) {
  if (!toast) return null;
  const Icon = toast.tone === "success" ? CheckCircle2 : CircleAlert;
  return (
    <div
      aria-live={toast.tone === "error" ? "assertive" : "polite"}
      className="fixed bottom-5 left-1/2 z-50 flex w-[min(92vw,26rem)] -translate-x-1/2 items-center gap-3 rounded-xl border border-white/10 bg-[#18151f]/95 px-4 py-3 text-sm text-white shadow-2xl backdrop-blur-xl"
      role={toast.tone === "error" ? "alert" : "status"}
    >
      <Icon aria-hidden="true" className={`size-5 shrink-0 ${toast.tone === "success" ? "text-emerald-300" : "text-rose-300"}`} />
      <span className="flex-1">{toast.message}</span>
      <Button aria-label="Dismiss notification" onClick={onDismiss} size="icon-sm" variant="ghost">
        <X className="size-4" />
      </Button>
    </div>
  );
}
