"use client";

import type { SocketConnectionStatus } from "@/hooks/useSocket";

export function ConnectionBanner({
  status,
  isPollingFallback = false,
}: {
  status: SocketConnectionStatus;
  isPollingFallback?: boolean;
}) {
  if (status === "connected" || status === "connecting") {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-wrap items-center justify-between gap-2 rounded-t-xl border-b border-amber-200 bg-amber-50 px-5 py-2.5 text-sm font-medium text-amber-900 lg:rounded-t-[15px]"
    >
      <div className="flex items-center gap-2">
        <span
          aria-hidden="true"
          className="inline-block h-2 w-2 rounded-full bg-amber-600"
        />
        <span>{status === "disconnected" ? "Disconnected" : "Reconnecting…"}</span>
      </div>
      {isPollingFallback ? (
        <span className="text-xs font-normal text-amber-800">
          Live socket offline. Refreshing updates every 5 seconds.
        </span>
      ) : null}
    </div>
  );
}
