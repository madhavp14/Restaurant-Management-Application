import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  POLLING_FALLBACK_INTERVAL_MS,
  getSocketBaseUrl,
  resetSharedSocketForTests,
  useSocket,
} from "@/hooks/useSocket";

type Handler = (...args: unknown[]) => void;

const mockSocketState = vi.hoisted(() => {
  const socketHandlers = new Map<string, Set<Handler>>();
  const managerHandlers = new Map<string, Set<Handler>>();

  const emitLocal = (map: Map<string, Set<Handler>>, event: string, ...args: unknown[]) => {
    const set = map.get(event);
    if (!set) return;
    for (const fn of set) {
      fn(...args);
    }
  };

  const mockSocket = {
    connected: false,
    active: true,
    on: vi.fn((event: string, fn: Handler) => {
      if (!socketHandlers.has(event)) socketHandlers.set(event, new Set());
      socketHandlers.get(event)!.add(fn);
      return mockSocket;
    }),
    removeAllListeners: vi.fn(() => {
      socketHandlers.clear();
      return mockSocket;
    }),
    connect: vi.fn(),
    disconnect: vi.fn(),
    emit: vi.fn(),
    io: {
      on: vi.fn((event: string, fn: Handler) => {
        if (!managerHandlers.has(event)) managerHandlers.set(event, new Set());
        managerHandlers.get(event)!.add(fn);
        return mockSocket.io;
      }),
      removeAllListeners: vi.fn(() => {
        managerHandlers.clear();
        return mockSocket.io;
      }),
    },
    __trigger: (event: string, ...args: unknown[]) => {
      emitLocal(socketHandlers, event, ...args);
    },
    __triggerManager: (event: string, ...args: unknown[]) => {
      emitLocal(managerHandlers, event, ...args);
    },
  };

  const ioMock = vi.fn(() => mockSocket);
  return { mockSocket, ioMock, socketHandlers, managerHandlers };
});

vi.mock("socket.io-client", () => ({
  io: mockSocketState.ioMock,
}));

describe("useSocket", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    resetSharedSocketForTests();
    mockSocketState.ioMock.mockClear();
    mockSocketState.mockSocket.connected = false;
    mockSocketState.mockSocket.active = true;
  });

  afterEach(() => {
    resetSharedSocketForTests();
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });

  it("uses backend origin when API URL includes its /api prefix", () => {
    vi.stubEnv("NEXT_PUBLIC_SOCKET_URL", "");
    vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api.example.test/api/");

    expect(getSocketBaseUrl()).toBe("https://api.example.test");
  });

  it("establishes a single shared socket connection and forwards ticket events", () => {
    const onTicketNew = vi.fn();
    const onTicketUpdated = vi.fn();

    const first = renderHook(() => useSocket({ onTicketNew, onTicketUpdated }));
    const second = renderHook(() => useSocket({ onTicketNew, onTicketUpdated }));

    expect(mockSocketState.ioMock).toHaveBeenCalledTimes(1);

    act(() => {
      mockSocketState.mockSocket.connected = true;
      mockSocketState.mockSocket.__trigger("connect");
    });

    expect(first.result.current.status).toBe("connected");
    expect(second.result.current.status).toBe("connected");
    expect(first.result.current.isPollingFallback).toBe(false);

    act(() => {
      mockSocketState.mockSocket.__trigger("ticket:new", {
        id: "t-1",
        tableNumber: "5",
        status: "new",
        items: [{ id: "i-1", nameSnapshot: "Idli", quantity: 2, priceSnapshotPaise: 5000 }],
      });
      mockSocketState.mockSocket.__trigger("ticket:updated", {
        id: "t-1",
        tableNumber: "5",
        status: "ready",
        items: [{ id: "i-1", nameSnapshot: "Idli", quantity: 2, priceSnapshotPaise: 5000 }],
      });
    });

    expect(onTicketNew).toHaveBeenCalledTimes(2);
    expect(onTicketUpdated).toHaveBeenCalledTimes(2);

    first.unmount();
    second.unmount();
  });

  it("switches to reconnecting state and runs 5-second polling fallback until reconnected", () => {
    const onPoll = vi.fn();
    const { result, unmount } = renderHook(() => useSocket({ onPoll }));

    act(() => {
      mockSocketState.mockSocket.connected = true;
      mockSocketState.mockSocket.__trigger("connect");
    });
    expect(result.current.status).toBe("connected");

    act(() => {
      mockSocketState.mockSocket.connected = false;
      mockSocketState.mockSocket.__trigger("disconnect", "transport close");
    });

    expect(result.current.status).toBe("reconnecting");
    expect(result.current.isPollingFallback).toBe(true);

    act(() => {
      vi.advanceTimersByTime(POLLING_FALLBACK_INTERVAL_MS);
    });
    expect(onPoll).toHaveBeenCalledTimes(1);

    act(() => {
      vi.advanceTimersByTime(POLLING_FALLBACK_INTERVAL_MS);
    });
    expect(onPoll).toHaveBeenCalledTimes(2);

    act(() => {
      mockSocketState.mockSocket.connected = true;
      mockSocketState.mockSocket.__triggerManager("reconnect", 1);
    });

    expect(result.current.status).toBe("connected");
    expect(result.current.isPollingFallback).toBe(false);

    act(() => {
      vi.advanceTimersByTime(POLLING_FALLBACK_INTERVAL_MS * 2);
    });
    expect(onPoll).toHaveBeenCalledTimes(2);

    unmount();
  });

  it("joins kitchen and waiter Socket.io rooms when requested", () => {
    mockSocketState.mockSocket.emit.mockClear();
    const { unmount } = renderHook(() =>
      useSocket({ joinKitchen: true, waiterId: "w-42" })
    );

    act(() => {
      mockSocketState.mockSocket.connected = true;
      mockSocketState.mockSocket.__trigger("connect");
    });

    expect(mockSocketState.mockSocket.emit).toHaveBeenCalledWith("join:kitchen");
    expect(mockSocketState.mockSocket.emit).toHaveBeenCalledWith("join:waiter", "w-42");

    unmount();
  });
});
