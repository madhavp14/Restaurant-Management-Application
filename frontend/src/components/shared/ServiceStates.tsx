"use client";

import { Button } from "@/components/ui/Button";

export function LoadingState({
  label = "Loading data...",
  cardCount = 3,
}: {
  label?: string;
  cardCount?: number;
}) {
  return (
    <div role="status" aria-live="polite" className="space-y-4">
      <p className="text-sm font-medium text-[#5c5955]">{label}</p>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: cardCount }, (_, index) => (
          <div
            key={index}
            aria-hidden="true"
            className="rounded-lg border border-[#e6e2dc] bg-[#faf9f7] p-4"
          >
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-[#f0ede8] pb-3">
              <div className="h-5 w-24 rounded bg-[#e8e5df]" />
              <div className="h-5 w-16 rounded bg-[#e8e5df]" />
            </div>
            <div className="space-y-2.5">
              <div className="h-4 w-full rounded bg-[#efece7]" />
              <div className="h-4 w-3/4 rounded bg-[#efece7]" />
              <div className="h-10 w-full rounded-md bg-[#efece7]" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="rounded-lg border border-dashed border-[#cfc9c0] bg-[#faf9f7] p-8 text-center">
      <h2 className="text-base font-semibold text-[#141413]">{title}</h2>
      <p className="mx-auto mt-1 max-w-md text-sm text-[#5c5955]">{description}</p>
      {actionLabel && onAction ? (
        <Button variant="primary" onClick={onAction} className="mt-4">
          {actionLabel}
        </Button>
      ) : null}
    </div>
  );
}

export function ErrorState({
  title = "Unable to load data",
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-lg border border-red-200 bg-red-50/80 p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <div>
        <h2 className="text-sm font-semibold text-red-900">{title}</h2>
        <p className="mt-0.5 text-sm text-red-800">{message}</p>
      </div>
      {onRetry ? (
        <Button variant="dangerOutline" onClick={onRetry} className="shrink-0">
          Retry
        </Button>
      ) : null}
    </div>
  );
}
