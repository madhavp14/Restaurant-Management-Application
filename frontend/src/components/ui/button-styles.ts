export type ButtonVariant =
  | "primary"
  | "accent"
  | "success"
  | "secondary"
  | "danger"
  | "dangerOutline"
  | "ghost";

export type ButtonSize = "sm" | "md" | "lg";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: "bg-[#141413] text-white hover:bg-[#2c2b29] border border-transparent",
  accent: "bg-[#c2410c] text-white hover:bg-[#9a3412] border border-transparent",
  success: "bg-green-700 text-white hover:bg-green-800 border border-transparent",
  secondary: "bg-white text-[#141413] border border-[#cfc9c0] hover:bg-[#faf9f7]",
  danger: "bg-red-700 text-white hover:bg-red-800 border border-transparent",
  dangerOutline:
    "bg-white text-red-700 border border-red-200 hover:bg-red-50",
  ghost:
    "bg-transparent text-[#5c5955] hover:bg-[#f0ede8] hover:text-[#141413] border border-transparent",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "min-h-11 px-3 py-1.5 text-xs",
  md: "min-h-11 px-4 py-2 text-sm",
  lg: "min-h-12 px-5 py-2.5 text-sm",
};

export function getButtonClasses({
  variant = "primary",
  size = "md",
  className = "",
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
} = {}): string {
  return `inline-flex items-center justify-center gap-2 rounded-md font-semibold transition-colors disabled:opacity-50 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`.trim();
}
