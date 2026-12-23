"use client";

import { useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { normalizeTicketSocketPayload } from "@/lib/services/order-service";
import type { TicketSocketEventPayload } from "@/types/order";

export type SocketConnectionStatus =
  | "connecting"
  | "connected"
  | "reconnecting"
  | "disconnected";

export const POLLING_FALLBACK_INTERVAL_MS = 5000;

export interface UseSocketOptions {
  enabled?: boolean;
  joinKitchen?: boolean;
  waiterId?: string;
  onTicketNew?: (payload: TicketSocketEventPayload) => void;
  onTicketUpdated?: (payload: TicketSocketEventPayload) => void;
  onPoll?: () => void | Promise<void>;
}

export interface UseSocketResult {
  status: SocketConnectionStatus;
  isPollingFallback: boolean;
}

type StatusListener = (status: SocketConnectionStatus) => void;
type TicketEventListener = (payload: TicketSocketEventPayload) => void;

let sharedSocket: Socket | null = null;
let sharedStatus: SocketConnectionStatus = "connecting";
let activeConsumers = 0;
let kitchenJoinConsumers = 0;

const activeWaiterIds = new Map<string, number>();
const statusListeners = new Set<StatusListener>();
const ticketNewListeners = new Set<TicketEventListener>();
const ticketUpdatedListeners = new Set<TicketEventListener>();

function emitRoomSubscriptions(socket: Socket | null) {
  if (!socket || !socket.connected || typeof socket.emit !== "function") {
    return;
  }
  if (kitchenJoinConsumers > 0) {
    socket.emit("join:kitchen");
  }
  for (const [id, count] of activeWaiterIds.entries()) {
    if (count > 0 && id) {
      socket.emit("join:waiter", id);
    }
  }
}

export function getSocketBaseUrl(): string {
  const configured =
    process.env.NEXT_PUBLIC_SOCKET_URL?.trim() ||
    process.env.NEXT_PUBLIC_API_URL?.trim();
  if (!configured) {
    return typeof window !== "undefined" ? window.location.origin : "";
  }
  return configured.replace(/\/api\/?$/i, "").replace(/\/+$/, "");
}

function broadcastStatus(next: SocketConnectionStatus) {
  sharedStatus = next;
  for (const listener of statusListeners) {
    listener(next);
  }
}

function ensureSharedSocket(): Socket | null {
  if (typeof window === "undefined") {
    return null;
  }

  if (sharedSocket) {
    if (!sharedSocket.connected && !sharedSocket.active) {
      sharedSocket.connect();
    }
    return sharedSocket;
  }

  const socketUrl = getSocketBaseUrl();
  const socket = io(socketUrl, {
    withCredentials: true,
    autoConnect: true,
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
    transports: ["websocket", "polling"],
  });

  sharedStatus = socket.connected ? "connected" : "connecting";

  socket.on("connect", () => {
    broadcastStatus("connected");
    emitRoomSubscriptions(socket);
  });

  socket.on("disconnect", (reason) => {
    if (reason === "io client disconnect") {
      broadcastStatus("disconnected");
      return;
    }
    broadcastStatus("reconnecting");
    if (!socket.active) {
      socket.connect();
    }
  });

  socket.on("connect_error", () => {
    broadcastStatus("reconnecting");
  });

  socket.io.on("reconnect_attempt", () => {
    broadcastStatus("reconnecting");
  });

  socket.io.on("reconnect", () => {
    broadcastStatus("connected");
    emitRoomSubscriptions(socket);
  });

  socket.io.on("reconnect_failed", () => {
    broadcastStatus("disconnected");
  });

  socket.on("ticket:new", (raw: unknown) => {
    const normalized = normalizeTicketSocketPayload(raw);
    if (!normalized) {
      return;
    }
    for (const listener of ticketNewListeners) {
      listener(normalized);
    }
  });

  socket.on("ticket:updated", (raw: unknown) => {
    const normalized = normalizeTicketSocketPayload(raw);
    if (!normalized) {
      return;
    }
    for (const listener of ticketUpdatedListeners) {
      listener(normalized);
    }
  });

  sharedSocket = socket;
  return sharedSocket;
}

function releaseSharedSocketIfUnused() {
  if (activeConsumers > 0 || !sharedSocket) {
    return;
  }
  sharedSocket.removeAllListeners();
  sharedSocket.io.removeAllListeners();
  sharedSocket.disconnect();
  sharedSocket = null;
  sharedStatus = "connecting";
}

/** Test utility to reset module-level socket state between isolated unit tests. */
export function resetSharedSocketForTests() {
  if (sharedSocket) {
    sharedSocket.removeAllListeners();
    sharedSocket.io.removeAllListeners();
    sharedSocket.disconnect();
    sharedSocket = null;
  }
  activeConsumers = 0;
  kitchenJoinConsumers = 0;
  activeWaiterIds.clear();
  sharedStatus = "connecting";
  statusListeners.clear();
  ticketNewListeners.clear();
  ticketUpdatedListeners.clear();
}

export function useSocket(options: UseSocketOptions = {}): UseSocketResult {
  const {
    enabled = true,
    joinKitchen = false,
    waiterId,
    onTicketNew,
    onTicketUpdated,
    onPoll,
  } = options;

  const [status, setStatus] = useState<SocketConnectionStatus>(
    enabled ? sharedStatus : "disconnected"
  );

  const onTicketNewRef = useRef(onTicketNew);
  const onTicketUpdatedRef = useRef(onTicketUpdated);
  const onPollRef = useRef(onPoll);

  useEffect(() => {
    onTicketNewRef.current = onTicketNew;
    onTicketUpdatedRef.current = onTicketUpdated;
    onPollRef.current = onPoll;
  });

  useEffect(() => {
    if (!enabled) {
      return;
    }

    activeConsumers += 1;
    if (joinKitchen) {
      kitchenJoinConsumers += 1;
    }
    if (waiterId) {
      activeWaiterIds.set(waiterId, (activeWaiterIds.get(waiterId) ?? 0) + 1);
    }

    const socket = ensureSharedSocket();

    const handleStatus: StatusListener = (nextStatus) => {
      setStatus(nextStatus);
    };

    const handleNew: TicketEventListener = (payload) => {
      onTicketNewRef.current?.(payload);
    };

    const handleUpdated: TicketEventListener = (payload) => {
      onTicketUpdatedRef.current?.(payload);
    };

    statusListeners.add(handleStatus);
    ticketNewListeners.add(handleNew);
    ticketUpdatedListeners.add(handleUpdated);
    if (socket?.connected) {
      emitRoomSubscriptions(socket);
      queueMicrotask(() => setStatus("connected"));
    }

    return () => {
      statusListeners.delete(handleStatus);
      ticketNewListeners.delete(handleNew);
      ticketUpdatedListeners.delete(handleUpdated);
      if (joinKitchen) {
        kitchenJoinConsumers = Math.max(0, kitchenJoinConsumers - 1);
      }
      if (waiterId) {
        const next = Math.max(0, (activeWaiterIds.get(waiterId) ?? 1) - 1);
        if (next === 0) activeWaiterIds.delete(waiterId);
        else activeWaiterIds.set(waiterId, next);
      }
      activeConsumers = Math.max(0, activeConsumers - 1);
      releaseSharedSocketIfUnused();
    };
  }, [enabled, joinKitchen, waiterId]);

  const effectiveStatus: SocketConnectionStatus = enabled ? status : "disconnected";
  const isPollingFallback =
    enabled && (effectiveStatus === "reconnecting" || effectiveStatus === "disconnected");

  useEffect(() => {
    if (!isPollingFallback) {
      return;
    }

    const timer = window.setInterval(() => {
      void onPollRef.current?.();
    }, POLLING_FALLBACK_INTERVAL_MS);

    return () => {
      window.clearInterval(timer);
    };
  }, [isPollingFallback]);

  return {
    status: effectiveStatus,
    isPollingFallback,
  };
}
