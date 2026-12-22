# DESIGN.md: Restaurant POS Design Standard

Dial: ENERGY 2 / RHYTHM 2 / MOTION 1
Style Archetype: Framed Sheet (Warm Stone Hospitality POS)
Reference Benchmark: Modern commercial restaurant POS and expeditor tools (Square for Restaurants, Toast KDS, Lightspeed Restaurant, Sunday Checkout) paired with the Framed Sheet app architecture.

## 1. Visual Identity & Shell Architecture

- **L-Frame + Inset White Sheet:** The left navigation rail (`236px`) and compact top workspace bar (`48px`) share a single warm stone chrome ground (`#F4F2EE`) with no divider line between them. The operational workspace sits inside a pure white inset sheet (`#FFFFFF`) offset `8px` from the right and bottom window edges, with `16px` corners (`rounded-2xl`), a `1px` border (`#E6E2DC`), and zero resting drop shadow.
- **Mobile & Tablet Fold:** Below `1024px`, the L-frame collapses into a `48px` warm-stone top header carrying the product mark, current section, and a compact `Menu` drawer button (`44px` hit box via `before:-inset-1.5`) that opens the left slide-in drawer (`duration-200 ease-in-out`) and returns focus on `Escape`.
- **Receding Chrome:** Navigation active state uses a soft warm-stone fill (`#E8E5DF`) with dark ink (`#141413`) and an active `#C2410C` indicator dot, keeping chrome calm so live service data, kitchen urgency, and checkout totals carry visual weight.
- **Product Mark:** Custom geometric cloche-and-pass SVG mark (`#141413` + `#C2410C` accent stroke) paired with `Passline POS` and workspace scope `Floor & Pass`.

## 2. Color Tokens (WCAG AA >= 4.5:1 Verified)

```css
:root {
  --ground: #f4f2ee;
  --surface: #ffffff;
  --raised: #faf9f7;
  --active: #e8e5df;
  --border: #e6e2dc;
  --rule: #f0ede8;
  --control: #cfc9c0;
  --text: #141413;
  --muted: #5c5955;
  --primary: #141413;
  --accent: #c2410c;
  --accent-soft: #fff4ed;
  --positive: #15803d;
  --negative: #b91c1c;
  --warning: #92400e;
}
```

### Status Colors (Always Paired With Text Label & Glyph)

| Status | Background | Text Ink | Border |
|---|---|---|---|
| `new` | `#EFF6FF` | `#1D4ED8` | `#BFDBFE` |
| `preparing` | `#FFFBEB` | `#92400E` | `#FDE68A` |
| `ready` | `#F0FDF4` | `#166534` | `#BBF7D0` |
| `served` | `#F4F2EE` | `#44403C` | `#D6D3CD` |
| `unpaid` | `#FFFBEB` | `#92400E` | `#FDE68A` |
| `partial` | `#EFF6FF` | `#1D4ED8` | `#BFDBFE` |
| `paid` | `#F0FDF4` | `#166534` | `#BBF7D0` |

## 3. Typography & Controls

- **Primary Sans:** `IBM Plex Sans` (`400`, `500`, `600`, `700`).
- **Technical / Financial Mono:** `IBM Plex Mono` (`400`, `500`, `600`) strictly for ticket codes (`#T101`), bill numbers (`#B501`), elapsed timers (`07m 11s`), and tabular rupee figures (`font-variant-numeric: tabular-nums`).
- **Uniform Buttons:** Shared `Button` & `getButtonClasses` (`rounded-md font-semibold min-h-11`, variants `primary`, `accent`, `success`, `secondary`, `danger`, `dangerOutline`, `ghost`).
- **Dropdowns & Date Pickers:** Custom SVG chevron at `right 0.75rem` with `pl-3 pr-10` on all `<select>` inputs; `DatePicker` & `DateTimePicker` popover triggers with range validation (`minDate` / `maxDate`).
- **URL Filter State:** `nuqs` (`NuqsAdapter`) per page inside `<Suspense>` boundaries; sidebar `<Link>` navigation clears page-specific query parameters on switch.
