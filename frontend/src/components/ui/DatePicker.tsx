"use client";

import { useEffect, useMemo, useRef, useState } from "react";

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"] as const;

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function parseYmd(raw: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(raw.trim());
  if (!match) return null;
  const year = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10) - 1;
  const day = Number.parseInt(match[3], 10);
  if (month < 0 || month > 11 || day < 1 || day > 31) return null;
  return { year, month, day };
}

function parseTimePart(raw: string): string {
  const match = /T(\d{2}:\d{2})/.exec(raw.trim());
  return match ? match[1] : "19:00";
}

function formatReadableDate(ymd: { year: number; month: number; day: number }): string {
  return `${ymd.day} ${MONTH_NAMES[ymd.month]} ${ymd.year}`;
}

function buildMonthCells(year: number, month: number): Array<number | null> {
  const firstDayOfWeek = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: Array<number | null> = [];
  for (let i = 0; i < firstDayOfWeek; i += 1) {
    cells.push(null);
  }
  for (let d = 1; d <= daysInMonth; d += 1) {
    cells.push(d);
  }
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }
  return cells;
}

function isOutOfRange(ymdStr: string, minDate?: string, maxDate?: string): boolean {
  if (minDate && ymdStr < minDate) return true;
  if (maxDate && ymdStr > maxDate) return true;
  return false;
}

function CalendarClockIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="mr-1.5 size-4 shrink-0 opacity-70"
      aria-hidden="true"
    >
      <path d="M16 14v2.2l1.6 1" />
      <path d="M16 2v3" />
      <path d="M21 7.338V5a2 2 0 00-2-2H5a2 2 0 00-2 2v14a2 2 0 002 2h2.338" />
      <path d="M3 9h5.859" />
      <path d="M8 2v3" />
      <circle cx="16" cy="16" r="6" />
    </svg>
  );
}

interface BasePickerProps {
  id: string;
  value: string;
  onChange: (nextValue: string) => void;
  placeholder?: string;
  disabled?: boolean;
  allowClear?: boolean;
  includeTime?: boolean;
  minDate?: string;
  maxDate?: string;
  invalid?: boolean;
}

function PopoverDateField({
  id,
  value,
  onChange,
  placeholder = "Select date",
  disabled = false,
  allowClear = false,
  includeTime = false,
  minDate,
  maxDate,
  invalid = false,
}: BasePickerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const [open, setOpen] = useState(false);
  const [popoverStyle, setPopoverStyle] = useState<{ top: number; left: number } | null>(
    null
  );

  const selected = useMemo(() => parseYmd(value), [value]);
  const timeValue = useMemo(() => parseTimePart(value), [value]);

  const [viewYear, setViewYear] = useState<number>(() => selected?.year ?? 2026);
  const [viewMonth, setViewMonth] = useState<number>(() => selected?.month ?? 11);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const displayLabel = useMemo(() => {
    if (!selected) return placeholder;
    const dateText = formatReadableDate(selected);
    return includeTime ? `${dateText}, ${timeValue}` : dateText;
  }, [selected, placeholder, includeTime, timeValue]);

  const handleToggleOpen = () => {
    if (disabled) return;
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        if (selected) {
          setViewYear(selected.year);
          setViewMonth(selected.month);
        } else {
          const now = new Date();
          setViewYear(now.getFullYear());
          setViewMonth(now.getMonth());
        }
        if (triggerRef.current && typeof window !== "undefined") {
          const rect = triggerRef.current.getBoundingClientRect();
          const popoverHeight = includeTime ? 390 : 320;
          const spaceBelow = window.innerHeight - rect.bottom;
          const top =
            spaceBelow >= popoverHeight || spaceBelow >= rect.top
              ? rect.bottom + 6
              : Math.max(8, rect.top - popoverHeight - 6);
          const left = Math.max(
            8,
            Math.min(rect.left, window.innerWidth - 296)
          );
          setPopoverStyle({ top, left });
        }
      }
      return next;
    });
  };

  const handleSelectDay = (day: number) => {
    const ymdStr = `${viewYear}-${pad2(viewMonth + 1)}-${pad2(day)}`;
    if (isOutOfRange(ymdStr, minDate, maxDate)) {
      return;
    }
    if (includeTime) {
      onChange(`${ymdStr}T${timeValue}`);
    } else {
      onChange(ymdStr);
      setOpen(false);
    }
  };

  const handleTimeChange = (nextTime: string) => {
    const safeTime = /^\d{2}:\d{2}$/.test(nextTime) ? nextTime : "19:00";
    if (selected) {
      onChange(
        `${selected.year}-${pad2(selected.month + 1)}-${pad2(selected.day)}T${safeTime}`
      );
      return;
    }
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
    const fallbackYmd =
      minDate && todayStr < minDate
        ? minDate
        : maxDate && todayStr > maxDate
          ? maxDate
          : todayStr;
    onChange(`${fallbackYmd}T${safeTime}`);
  };

  const stepMonth = (delta: number) => {
    const nextDate = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(nextDate.getFullYear());
    setViewMonth(nextDate.getMonth());
  };

  const cells = useMemo(
    () => buildMonthCells(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  return (
    <div ref={containerRef} className="relative w-full">
      <button
        ref={triggerRef}
        id={id}
        type="button"
        data-slot="popover-trigger"
        data-variant="outline"
        data-size="default"
        data-state={open ? "open" : "closed"}
        aria-haspopup="dialog"
        aria-expanded={open}
        data-invalid={invalid ? "true" : undefined}
        disabled={disabled}
        title={displayLabel}
        onClick={handleToggleOpen}
        className={`group/button inline-flex min-h-11 w-full shrink-0 items-center justify-start gap-1.5 rounded-md border bg-white px-3 text-sm font-normal whitespace-nowrap transition-all outline-none select-none hover:border-[#141413]/40 hover:bg-[#faf9f7] aria-expanded:border-[#141413]/40 aria-expanded:bg-[#faf9f7] disabled:pointer-events-none disabled:opacity-50 ${
          invalid ? "border-red-500" : "border-[#cfc9c0]"
        } ${selected ? "text-[#141413]" : "text-[#5c5955]"}`}
      >
        <CalendarClockIcon />
        <span className="truncate">{displayLabel}</span>
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="Calendar picker"
          style={
            popoverStyle
              ? { top: `${popoverStyle.top}px`, left: `${popoverStyle.left}px` }
              : undefined
          }
          className="fixed z-50 w-72 rounded-lg border border-[#e6e2dc] bg-white p-3 shadow-xl"
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <button
              type="button"
              aria-label="Previous month"
              onClick={() => stepMonth(-1)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#cfc9c0] bg-white text-sm font-semibold text-[#141413] hover:bg-[#faf9f7]"
            >
              &lt;
            </button>
            <span className="text-sm font-semibold text-[#141413]">
              {MONTH_NAMES[viewMonth]} {viewYear}
            </span>
            <button
              type="button"
              aria-label="Next month"
              onClick={() => stepMonth(1)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#cfc9c0] bg-white text-sm font-semibold text-[#141413] hover:bg-[#faf9f7]"
            >
              &gt;
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center">
            {WEEKDAYS.map((dayName) => (
              <span
                key={dayName}
                className="py-1 text-xs font-medium text-[#5c5955]"
              >
                {dayName}
              </span>
            ))}
            {cells.map((dayNum, idx) => {
              if (dayNum === null) {
                return <span key={`empty-${idx}`} aria-hidden="true" />;
              }
              const ymdStr = `${viewYear}-${pad2(viewMonth + 1)}-${pad2(dayNum)}`;
              const isDayDisabled = isOutOfRange(ymdStr, minDate, maxDate);
              const isSelected =
                selected?.year === viewYear &&
                selected?.month === viewMonth &&
                selected?.day === dayNum;

              return (
                <button
                  key={`${viewYear}-${viewMonth}-${dayNum}`}
                  type="button"
                  disabled={isDayDisabled}
                  onClick={() => handleSelectDay(dayNum)}
                  aria-pressed={isSelected}
                  className={`inline-flex h-9 w-full items-center justify-center rounded-md font-mono text-xs font-medium transition-colors disabled:pointer-events-none disabled:opacity-35 ${
                    isSelected
                      ? "bg-[#141413] font-semibold text-white"
                      : "text-[#141413] hover:bg-[#f4f2ee]"
                  }`}
                >
                  {dayNum}
                </button>
              );
            })}
          </div>

          {includeTime ? (
            <div className="mt-3 space-y-1.5 border-t border-[#f0ede8] pt-3">
              <label
                htmlFor={`${id}-time`}
                className="block text-xs font-medium text-[#5c5955]"
              >
                Time
              </label>
              <input
                id={`${id}-time`}
                type="time"
                value={timeValue}
                onChange={(event) => handleTimeChange(event.target.value)}
                className="min-h-10 w-full rounded-md border border-[#cfc9c0] bg-white px-3 py-1.5 font-mono text-sm text-[#141413]"
              />
            </div>
          ) : null}

          <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#f0ede8] pt-2.5">
            {allowClear && value ? (
              <button
                type="button"
                onClick={() => {
                  onChange("");
                  setOpen(false);
                }}
                className="text-xs font-semibold text-[#5c5955] hover:text-[#141413]"
              >
                Clear
              </button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  const ymd = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
                  if (isOutOfRange(ymd, minDate, maxDate)) {
                    return;
                  }
                  setViewYear(now.getFullYear());
                  setViewMonth(now.getMonth());
                  onChange(includeTime ? `${ymd}T${timeValue}` : ymd);
                  if (!includeTime) setOpen(false);
                }}
                className="rounded-md px-2.5 py-1 text-xs font-semibold text-[#c2410c] hover:bg-[#fff4ed]"
              >
                Today
              </button>
              {includeTime ? (
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-md bg-[#141413] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#2c2b29]"
                >
                  Done
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function DatePicker(props: Omit<BasePickerProps, "includeTime">) {
  return <PopoverDateField {...props} includeTime={false} />;
}

export function DateTimePicker(props: Omit<BasePickerProps, "includeTime">) {
  return <PopoverDateField {...props} includeTime={true} />;
}
