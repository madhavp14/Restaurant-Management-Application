"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";
import { StaffShell } from "@/components/layout/StaffShell";
import { LoadingState } from "@/components/shared/ServiceStates";
import {
  Button,
  DatePicker,
  DateTimePicker,
  EmptyState,
  ErrorBanner,
  Modal,
  StatusBadge,
  type SharedStatusTone,
} from "@/components/ui";
import { ApiClientError } from "@/lib/api";
import { formatDateTime, getTodayDateInputValue } from "@/lib/formatters";
import {
  createReservation,
  fetchReservations,
  fetchTables,
  seatReservation,
  updateReservationStatus,
} from "@/lib/services/management-service";
import {
  RESERVATION_STATUSES,
  createReservationSchema,
  type DiningTable,
  type ReservationRecord,
  type ReservationStatus,
} from "@/types/management";

const RESERVATION_FILTER_VALUES = ["all", ...RESERVATION_STATUSES] as const;

const RESERVATION_BADGE: Record<
  ReservationStatus,
  { label: string; tone: SharedStatusTone }
> = {
  confirmed: { label: "Confirmed", tone: "info" },
  seated: { label: "Seated", tone: "success" },
  cancelled: { label: "Cancelled", tone: "danger" },
  completed: { label: "Completed", tone: "neutral" },
};

const resolveTableNumbers = (
  resList: ReservationRecord[],
  tblList: DiningTable[]
): ReservationRecord[] => {
  const map = new Map(tblList.map((t) => [t.id, t.number]));
  return resList.map((item) => {
    const mapped = map.get(item.tableId);
    if (mapped && !/^\d+$/.test(item.tableNumber)) {
      return { ...item, tableNumber: mapped };
    }
    return item;
  });
};

function ReservationsPageContent() {
  const [reservations, setReservations] = useState<ReservationRecord[]>([]);
  const [tables, setTables] = useState<DiningTable[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [dateFilter, setDateFilter] = useQueryState(
    "date",
    parseAsString.withDefault("")
  );
  const [statusFilter, setStatusFilter] = useQueryState(
    "status",
    parseAsStringLiteral(RESERVATION_FILTER_VALUES).withDefault("all")
  );
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [partySizeInput, setPartySizeInput] = useState("2");
  const [reservationTime, setReservationTime] = useState("");
  const [tableId, setTableId] = useState("");
  const [notes, setNotes] = useState("");
  const [todayYmd, setTodayYmd] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadData = useCallback(async (selectedDate?: string, selectedStatus?: "all" | ReservationStatus) => {
    setError(null);
    try {
      const [resList, tblList] = await Promise.all([
        fetchReservations({
          date: selectedDate || undefined,
          status: selectedStatus && selectedStatus !== "all" ? selectedStatus : undefined,
        }),
        fetchTables(),
      ]);
      setReservations(resolveTableNumbers(resList, tblList));
      setTables(tblList);
      setTableId((prev) => prev || tblList[0]?.id || "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load reservations.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([fetchReservations(), fetchTables()])
      .then(([resList, tblList]) => {
        if (!active) return;
        setTodayYmd(getTodayDateInputValue());
        setReservations(resolveTableNumbers(resList, tblList));
        setTables(tblList);
        setTableId((prev) => prev || tblList[0]?.id || "");
        setError(null);
      })
      .catch((err) => {
        if (active) {
          setTodayYmd(getTodayDateInputValue());
          setError(err instanceof Error ? err.message : "Failed to load reservations.");
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredReservations = useMemo(() => {
    return reservations.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) {
        return false;
      }
      if (dateFilter && !item.reservationTime.startsWith(dateFilter)) {
        return false;
      }
      return true;
    });
  }, [reservations, statusFilter, dateFilter]);

  const handleSeatGuest = async (reservation: ReservationRecord) => {
    setActionError(null);
    setBusyId(reservation.id);
    try {
      const updated = await seatReservation(reservation.id);
      const enriched = resolveTableNumbers([updated], tables)[0];
      setReservations((prev) =>
        prev.map((entry) => (entry.id === reservation.id ? enriched : entry))
      );
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Could not seat reservation."
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleCancel = async (reservation: ReservationRecord) => {
    setActionError(null);
    setBusyId(reservation.id);
    try {
      const updated = await updateReservationStatus(reservation.id, "cancelled");
      const enriched = resolveTableNumbers([updated], tables)[0];
      setReservations((prev) =>
        prev.map((entry) => (entry.id === reservation.id ? enriched : entry))
      );
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Could not cancel reservation."
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);

    if (todayYmd && reservationTime && reservationTime.slice(0, 10) < todayYmd) {
      setFormError("Reservation date cannot be in the past.");
      return;
    }

    const parsed = createReservationSchema.safeParse({
      guestName,
      guestPhone: guestPhone.trim() || undefined,
      partySize: Number.parseInt(partySizeInput, 10),
      reservationTime: reservationTime
        ? new Date(reservationTime).toISOString()
        : "",
      tableId,
      notes: notes.trim() || undefined,
    });

    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Check reservation fields.");
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await createReservation(parsed.data);
      const enriched = resolveTableNumbers([created], tables)[0];
      setReservations((prev) => [enriched, ...prev]);
      setGuestName("");
      setGuestPhone("");
      setPartySizeInput("2");
      setReservationTime("");
      setNotes("");
      setModalOpen(false);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 409) {
        setFormError(
          "This table has another reservation within the 90-minute overlap window. Pick a different time or table."
        );
      } else {
        setFormError(
          err instanceof Error ? err.message : "Could not create reservation."
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1200px] space-y-6">
      <header className="flex flex-col gap-4 border-b border-[#f0ede8] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#141413]">
            Reservations
          </h1>
          <p className="mt-1 text-sm text-[#5c5955]">
            Schedule dining bookings, prevent 90-minute table overlaps, and seat guests.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Button
            variant="secondary"
            onClick={() => {
              setIsLoading(true);
              void loadData(dateFilter, statusFilter);
            }}
          >
            Refresh
          </Button>
          <Button variant="accent" onClick={() => setModalOpen(true)}>
            New Reservation
          </Button>
        </div>
      </header>

      <div className="flex flex-wrap items-end gap-3">
        <div className="w-full sm:w-52">
          <label
            htmlFor="reservation-date-filter"
            className="block text-xs font-medium text-[#5c5955]"
          >
            Filter by Date
          </label>
          <div className="mt-1">
            <DatePicker
              id="reservation-date-filter"
              value={dateFilter}
              onChange={(next) => void setDateFilter(next || null)}
              placeholder="All dates"
              allowClear
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="reservation-status-filter"
            className="block text-xs font-medium text-[#5c5955]"
          >
            Status
          </label>
          <select
            id="reservation-status-filter"
            value={statusFilter}
            onChange={(e) =>
              void setStatusFilter(
                e.target.value as (typeof RESERVATION_FILTER_VALUES)[number]
              )
            }
            className="mt-1 min-h-11 rounded-md border border-[#cfc9c0] bg-white py-2 pl-3 pr-10 text-sm font-medium text-[#141413]"
          >
            <option value="all">All Statuses</option>
            {RESERVATION_STATUSES.map((st) => (
              <option key={st} value={st}>
                {RESERVATION_BADGE[st].label}
              </option>
            ))}
          </select>
        </div>

        {dateFilter || statusFilter !== "all" ? (
          <Button
            variant="ghost"
            onClick={() => {
              void setDateFilter(null);
              void setStatusFilter("all");
            }}
          >
            Clear Filters
          </Button>
        ) : null}
      </div>

      {actionError ? (
        <ErrorBanner title="Reservation action failed" message={actionError} />
      ) : null}

      {isLoading ? (
        <LoadingState label="Loading reservations..." cardCount={3} />
      ) : error ? (
        <ErrorBanner
          title="Could not load reservations"
          message={error}
          onRetry={() => {
            setIsLoading(true);
            void loadData(dateFilter, statusFilter);
          }}
        />
      ) : filteredReservations.length === 0 ? (
        <EmptyState
          title="No reservations found"
          description="No bookings match the selected date or status."
          actionLabel="New Reservation"
          onAction={() => setModalOpen(true)}
        />
      ) : (
        <div className="space-y-3">
          {filteredReservations.map((booking) => {
            const badge = RESERVATION_BADGE[booking.status];
            return (
              <article
                key={booking.id}
                className="flex flex-col justify-between gap-4 rounded-lg border border-[#e6e2dc] bg-white p-4 sm:flex-row sm:items-center"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-semibold text-[#141413]">
                      {booking.guestName}
                    </h2>
                    <StatusBadge label={badge.label} tone={badge.tone} />
                  </div>
                  <p className="font-mono text-xs text-[#5c5955]">
                    Table {booking.tableNumber} · Party of {booking.partySize} ·{" "}
                    {formatDateTime(booking.reservationTime)}
                  </p>
                  {booking.guestPhone ? (
                    <p className="text-xs text-[#5c5955]">Phone: {booking.guestPhone}</p>
                  ) : null}
                  {booking.notes ? (
                    <p className="text-xs font-medium text-amber-900">
                      Note: {booking.notes}
                    </p>
                  ) : null}
                </div>

                {booking.status === "confirmed" ? (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="primary"
                      disabled={busyId === booking.id}
                      onClick={() => void handleSeatGuest(booking)}
                    >
                      Seat Guest
                    </Button>
                    <Button
                      variant="secondary"
                      disabled={busyId === booking.id}
                      onClick={() => void handleCancel(booking)}
                    >
                      Cancel
                    </Button>
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        title="Book Table Reservation"
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label htmlFor="res-guest-name" className="block text-sm font-medium text-[#141413]">
              Guest Name
            </label>
            <input
              id="res-guest-name"
              type="text"
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              placeholder="Guest full name"
              className="mt-1.5 min-h-11 w-full rounded-md border border-[#cfc9c0] px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="res-phone" className="block text-sm font-medium text-[#141413]">
                Phone (optional)
              </label>
              <input
                id="res-phone"
                type="tel"
                value={guestPhone}
                onChange={(e) => setGuestPhone(e.target.value)}
                placeholder="+91 98000 00000"
                className="mt-1.5 min-h-11 w-full rounded-md border border-[#cfc9c0] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="res-party-size" className="block text-sm font-medium text-[#141413]">
                Party Size
              </label>
              <input
                id="res-party-size"
                type="number"
                min={1}
                max={24}
                value={partySizeInput}
                onChange={(e) => setPartySizeInput(e.target.value)}
                className="mt-1.5 min-h-11 w-full rounded-md border border-[#cfc9c0] px-3 py-2 font-mono text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="res-time" className="block text-sm font-medium text-[#141413]">
                Date & Time
              </label>
              <div className="mt-1.5">
                <DateTimePicker
                  id="res-time"
                  value={reservationTime}
                  minDate={todayYmd || undefined}
                  onChange={setReservationTime}
                  placeholder="Select date & time"
                />
              </div>
            </div>

            <div>
              <label htmlFor="res-table" className="block text-sm font-medium text-[#141413]">
                Table
              </label>
              <select
                id="res-table"
                value={tableId}
                onChange={(e) => setTableId(e.target.value)}
                className="mt-1.5 min-h-11 w-full rounded-md border border-[#cfc9c0] bg-white py-2 pl-3 pr-10 text-sm"
              >
                <option value="">Select table</option>
                {tables.map((t) => (
                  <option key={t.id} value={t.id}>
                    Table {t.number} ({t.capacity} seats)
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="res-notes" className="block text-sm font-medium text-[#141413]">
              Notes (optional)
            </label>
            <textarea
              id="res-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="High chair, window preference..."
              className="mt-1.5 w-full rounded-md border border-[#cfc9c0] px-3 py-2 text-sm"
            />
          </div>

          {formError ? (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-sm font-medium text-red-800"
            >
              {formError}
            </div>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="accent" disabled={isSubmitting}>
              {isSubmitting ? "Booking..." : "Create Reservation"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default function ReservationsPage() {
  return (
    <StaffShell>
      <Suspense fallback={<LoadingState label="Loading reservations..." cardCount={3} />}>
        <ReservationsPageContent />
      </Suspense>
    </StaffShell>
  );
}
