"use client";

import { useEffect, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";

export function Modal({
  isOpen,
  title,
  onClose,
  children,
  maxWidthClass = "max-w-lg",
}: {
  isOpen: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  maxWidthClass?: string;
}) {
  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#141413]/40 p-4"
    >
      <div
        className={`flex max-h-[90vh] w-full ${maxWidthClass} flex-col overflow-hidden rounded-xl border border-[#e6e2dc] bg-white shadow-xl`}
      >
        <div className="flex items-center justify-between border-b border-[#e6e2dc] bg-[#faf9f7] px-5 py-3.5">
          <h2 id="modal-dialog-title" className="text-base font-semibold text-[#141413]">
            {title}
          </h2>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
        <div className="overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}
