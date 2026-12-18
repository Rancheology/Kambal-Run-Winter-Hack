"use client";
import { useEffect } from "react";

type Props = { message: string | null; onDone: () => void };

// Always rendered so the live region exists before the message arrives.
export default function Toast({ message, onDone }: Props) {
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(onDone, 4000);
    return () => clearTimeout(t);
  }, [message, onDone]);

  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 flex justify-center px-4">
      {message && (
        <p className="pointer-events-auto rounded-lg bg-text px-4 py-3 text-bg shadow-lg">{message}</p>
      )}
    </div>
  );
}
