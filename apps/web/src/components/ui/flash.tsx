"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

type Flash = (message: string) => void;
const FlashContext = createContext<Flash | null>(null);

/**
 * Page-level success notice. A form inside it reports success through `useFlash()`; the notice
 * shows at the top of the page and the page scrolls to it. It outlives the form: after a full
 * payment the invoice is paid and the payment form unmounts, so a message inside the form would vanish.
 */
export function FlashProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string | null>(null);
  const [seq, setSeq] = useState(0);
  const ref = useRef<HTMLParagraphElement>(null);
  const flash = useCallback<Flash>((m) => {
    setMessage(m);
    setSeq((n) => n + 1);
  }, []);
  useEffect(() => {
    if (!message) return;
    ref.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "smooth" });
    const t = setTimeout(() => setMessage(null), 8000);
    return () => clearTimeout(t);
  }, [message, seq]);
  return (
    <FlashContext.Provider value={flash}>
      {message ? (
        <p
          ref={ref}
          tabIndex={-1}
          role="status"
          className="rounded-xl bg-success-soft px-3 py-2 text-sm font-medium text-success outline-none"
        >
          {message}
        </p>
      ) : null}
      {children}
    </FlashContext.Provider>
  );
}

/** The page's notice setter, or null outside a FlashProvider (forms then show the message inline). */
export const useFlash = () => useContext(FlashContext);
