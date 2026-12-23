"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AuthContext } from "@/context/AuthContext";
import { useSocket, type SocketConnectionStatus } from "@/hooks/useSocket";
import { fetchOrders, fetchOrderTableOptions } from "@/lib/services/order-service";
import type { OrderStatus, OrderTicket, TicketSocketEventPayload } from "@/types/order";

export interface WaiterNotification {
  id: string;
  eventKey: string;
  title: string;
  message: string;
  status: OrderStatus;
  createdAt: number;
}

interface NotificationContextValue {
  notifications: WaiterNotification[];
  connectionStatus: SocketConnectionStatus;
  isPollingFallback: boolean;
  dismissNotification: (id: string) => void;
  pushTicketNotification: (
    kind: "new" | "updated",
    payload: TicketSocketEventPayload
  ) => void;
}

const NotificationContext = createContext<NotificationContextValue | null>(null);

const MAX_NOTIFICATIONS = 4;
const AUTO_DISMISS_MS = 6000;

function formatStatusWord(status: OrderStatus): string {
  if (status === "new") return "NEW";
  if (status === "preparing") return "PREPARING";
  if (status === "ready") return "READY";
  return "SERVED";
}

export function NotificationProvider({ children }: { children: ReactNode }) {
  const auth = useContext(AuthContext);
  const [notifications, setNotifications] = useState<WaiterNotification[]>([]);
  const seenEventsRef = useRef<Set<string>>(new Set());
  const lastKnownStatusRef = useRef<Map<string, OrderStatus>>(new Map());
  const tableNumberMapRef = useRef<Map<string, string>>(new Map());
  const timersRef = useRef<Map<string, number>>(new Map());

  const dismissNotification = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setNotifications((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushTicketNotification = useCallback(
    (kind: "new" | "updated", payload: TicketSocketEventPayload) => {
      const { ticket, changedItemName } = payload;
      const eventKey = `${kind}:${ticket.id}:${ticket.status}:${ticket.updatedAt}`;

      if (seenEventsRef.current.has(eventKey)) {
        return;
      }

      seenEventsRef.current.add(eventKey);
      if (seenEventsRef.current.size > 200) {
        const firstKey = seenEventsRef.current.values().next().value;
        if (firstKey) {
          seenEventsRef.current.delete(firstKey);
        }
      }

      lastKnownStatusRef.current.set(ticket.id, ticket.status);

      const resolvedTableNumber =
        /^\d+$/.test(ticket.tableNumber)
          ? ticket.tableNumber
          : tableNumberMapRef.current.get(ticket.tableId) ?? ticket.tableNumber;

      const itemLabel =
        changedItemName ?? ticket.items[0]?.nameSnapshot ?? `Order #${ticket.ticketNumber}`;

      const title =
        kind === "new"
          ? `New Order · Table ${resolvedTableNumber}`
          : `Order Update · Table ${resolvedTableNumber}`;

      const message =
        kind === "new"
          ? `Table ${resolvedTableNumber}: ${itemLabel} received (${ticket.items.length} item${ticket.items.length === 1 ? "" : "s"}).`
          : `Table ${resolvedTableNumber}: ${itemLabel} is ${formatStatusWord(ticket.status)}.`;

      const id = `${eventKey}-${Date.now()}`;
      const nextNotification: WaiterNotification = {
        id,
        eventKey,
        title,
        message,
        status: ticket.status,
        createdAt: Date.now(),
      };

      setNotifications((prev) => [nextNotification, ...prev].slice(0, MAX_NOTIFICATIONS));

      const timer = window.setTimeout(() => {
        dismissNotification(id);
      }, AUTO_DISMISS_MS);
      timersRef.current.set(id, timer);
    },
    [dismissNotification]
  );

  const handlePolledSnapshot = useCallback(async () => {
    try {
      const orders: OrderTicket[] = await fetchOrders();
      for (const order of orders) {
        const previous = lastKnownStatusRef.current.get(order.id);
        if (previous === undefined) {
          lastKnownStatusRef.current.set(order.id, order.status);
          continue;
        }
        if (previous !== order.status) {
          pushTicketNotification("updated", {
            ticket: order,
            previousStatus: previous,
          });
        }
      }
    } catch {
      // Polling errors are handled by the active screen's ErrorState.
    }
  }, [pushTicketNotification]);

  const isStaffUser = Boolean(
    auth?.user &&
      (auth.user.role === "waiter" ||
        auth.user.role === "kitchen" ||
        auth.user.role === "manager")
  );

  const { status: connectionStatus, isPollingFallback } = useSocket({
    enabled: isStaffUser,
    joinKitchen: isStaffUser,
    waiterId: auth?.user?.id,
    onTicketNew: (payload) => pushTicketNotification("new", payload),
    onTicketUpdated: (payload) => pushTicketNotification("updated", payload),
    onPoll: handlePolledSnapshot,
  });

  useEffect(() => {
    if (!isStaffUser) return;
    let active = true;
    fetchOrderTableOptions()
      .then((tables) => {
        if (!active) return;
        for (const tbl of tables) {
          if (tbl.id && tbl.number) {
            tableNumberMapRef.current.set(tbl.id, tbl.number);
          }
        }
      })
      .catch(() => {
        // Supplemental lookup only.
      });
    return () => {
      active = false;
    };
  }, [isStaffUser]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const timer of timers.values()) {
        window.clearTimeout(timer);
      }
      timers.clear();
    };
  }, []);

  const value = useMemo(
    () => ({
      notifications,
      connectionStatus,
      isPollingFallback,
      dismissNotification,
      pushTicketNotification,
    }),
    [
      notifications,
      connectionStatus,
      isPollingFallback,
      dismissNotification,
      pushTicketNotification,
    ]
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        aria-label="Waiter order notifications"
        className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
      >
        {notifications.map((item) => (
          <div
            key={item.id}
            role="status"
            className="pointer-events-auto flex items-start justify-between gap-3 rounded-lg border border-slate-300 bg-white p-3.5 shadow-md"
          >
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-900">{item.title}</p>
              <p className="mt-0.5 text-sm text-slate-700">{item.message}</p>
            </div>
            <button
              type="button"
              onClick={() => dismissNotification(item.id)}
              aria-label={`Dismiss notification: ${item.message}`}
              className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-md border border-[#cfc9c0] bg-white px-3 text-xs font-semibold text-[#141413] transition-colors hover:bg-[#faf9f7]"
            >
              Dismiss
            </button>
          </div>
        ))}
      </div>
    </NotificationContext.Provider>
  );
}

export function useNotifications(): NotificationContextValue {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error("useNotifications must be used inside NotificationProvider");
  }
  return ctx;
}
