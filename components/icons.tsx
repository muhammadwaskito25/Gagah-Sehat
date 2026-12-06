import type { ReactNode, SVGProps } from 'react'

type P = SVGProps<SVGSVGElement> & { size?: number }
const Svg = ({ size = 24, children, ...rest }: P & { children: ReactNode }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...rest}>
    {children}
  </svg>
)

export const IconTv = (p: P) => (
  <Svg {...p}><rect x="3" y="4" width="18" height="12" rx="2.5" /><path d="M8 20h8M12 16v4" /></Svg>
)
export const IconGamepad = (p: P) => (
  <Svg {...p}><path d="M7 8h10a4 4 0 0 1 3.9 4.9l-.7 3.4a2.4 2.4 0 0 1-4 1.2L14.4 16H9.6l-1.8 1.5a2.4 2.4 0 0 1-4-1.2l-.7-3.4A4 4 0 0 1 7 8Z" /><path d="M8.5 10.5v3M7 12h3" /><circle cx="15.5" cy="11.2" r=".6" fill="currentColor" /><circle cx="17.2" cy="12.9" r=".6" fill="currentColor" /></Svg>
)
export const IconMic = (p: P) => (
  <Svg {...p}><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7" /></Svg>
)
export const IconDice = (p: P) => (
  <Svg {...p}><rect x="4" y="4" width="16" height="16" rx="3.5" /><circle cx="8.8" cy="8.8" r=".9" fill="currentColor" /><circle cx="15.2" cy="8.8" r=".9" fill="currentColor" /><circle cx="12" cy="12" r=".9" fill="currentColor" /><circle cx="8.8" cy="15.2" r=".9" fill="currentColor" /><circle cx="15.2" cy="15.2" r=".9" fill="currentColor" /></Svg>
)
export const IconSpark = (p: P) => (
  <Svg {...p}><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3ZM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z" /></Svg>
)
export const IconClock = (p: P) => (
  <Svg {...p}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></Svg>
)
export const IconUsers = (p: P) => (
  <Svg {...p}><circle cx="9" cy="8" r="3.2" /><path d="M3 20a6 6 0 0 1 12 0M16 5.2a3.2 3.2 0 0 1 0 5.6M18 14.3a6 6 0 0 1 3 5.7" /></Svg>
)
export const IconCalendar = (p: P) => (
  <Svg {...p}><rect x="3.5" y="5" width="17" height="15.5" rx="3" /><path d="M8 3v4M16 3v4M3.5 10h17" /></Svg>
)
export const IconCheck = (p: P) => (
  <Svg {...p}><path d="M5 12.5l4.5 4.5L19 7.5" /></Svg>
)
export const IconArrow = (p: P) => (
  <Svg {...p}><path d="M5 12h14M13 6l6 6-6 6" /></Svg>
)
export const IconChat = (p: P) => (
  <Svg {...p}><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H11l-4.5 4v-4h0A2.5 2.5 0 0 1 4 13.5v-8Z" /></Svg>
)
export const IconPin = (p: P) => (
  <Svg {...p}><path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11Z" /><circle cx="12" cy="10" r="2.5" /></Svg>
)
export const IconX = (p: P) => (
  <Svg {...p}><path d="M6 6l12 12M18 6L6 18" /></Svg>
)
export const IconPlus = (p: P) => (
  <Svg {...p}><path d="M12 5v14M5 12h14" /></Svg>
)
export const IconMinus = (p: P) => (
  <Svg {...p}><path d="M5 12h14" /></Svg>
)
export const IconLogout = (p: P) => (
  <Svg {...p}><path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 8l-4 4 4 4M6 12h10" /></Svg>
)
export const IconBell = (p: P) => (
  <Svg {...p}><path d="M6 17V11a6 6 0 1 1 12 0v6l1.5 2h-15L6 17ZM10 21h4" /></Svg>
)

/** Pilih ikon dari nama fasilitas (huruf besar-kecil bebas). */
export function featureIcon(name: string) {
  const n = name.toLowerCase()
  if (/tv|layar|monitor|proyektor/.test(n)) return IconTv
  if (/ps|playstation|konsol|console|switch|xbox|game(?!s)/.test(n)) return IconGamepad
  if (/karaoke|mic|nyanyi/.test(n)) return IconMic
  if (/board|kartu|dadu|catur|uno/.test(n)) return IconDice
  return IconSpark
}
