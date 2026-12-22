export type SharedStatusTone = "info" | "warning" | "success" | "danger" | "neutral";

const TONE_CLASSES: Record<SharedStatusTone, string> = {
  info: "border-blue-200 bg-blue-50 text-blue-700",
  warning: "border-amber-300 bg-amber-50 text-amber-900",
  success: "border-green-300 bg-green-50 text-green-800",
  danger: "border-red-300 bg-red-50 text-red-800",
  neutral: "border-[#d6d3cd] bg-[#f4f2ee] text-[#44403c]",
};

function ToneGlyph({ tone }: { tone: SharedStatusTone }) {
  if (tone === "success") {
    return (
      <svg
        className="h-3 w-3 shrink-0"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.1"
        aria-hidden="true"
      >
        <path d="M3.5 8.5 6.5 11.5 12.5 4.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (tone === "warning" || tone === "danger") {
    return (
      <svg
        className="h-3 w-3 shrink-0"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden="true"
      >
        <path d="M8 4.2V8.8" strokeLinecap="round" />
        <circle cx="8" cy="11.8" r="0.8" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg className="h-2.5 w-2.5 shrink-0" viewBox="0 0 12 12" aria-hidden="true">
      <circle cx="6" cy="6" r="4" fill="currentColor" />
    </svg>
  );
}

export function StatusBadge({
  label,
  tone = "neutral",
}: {
  label: string;
  tone?: SharedStatusTone;
}) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-semibold ${TONE_CLASSES[tone]}`}
    >
      <ToneGlyph tone={tone} />
      <span>{label}</span>
    </span>
  );
}
