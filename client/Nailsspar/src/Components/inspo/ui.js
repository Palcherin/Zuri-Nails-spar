// Shared class strings for the inspo pages. Plain Tailwind utilities with fixed hex colours,
// so these pages need nothing from index.css or tailwind.config.
//   #3b1f2e ink   #5a3a4b muted   #c9677e / #a94560 pink   #fbeff0 blush
//   #1f0d2e dark purple   #150720 darkest purple   #f28ab8 rose

export const WRAP = 'mx-auto w-[min(1240px,100%_-_40px)]';
export const SERIF = "font-['Cormorant_Garamond',serif]";
export const SANS = "font-['Jost',sans-serif]";

const FOCUS = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c9677e]';
const FOCUS_DARK = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f28ab8]';

export const EYEBROW = 'text-[.72rem] font-medium uppercase tracking-[.3em]';
export const CHIP = `rounded-full border border-[#3b1f2e]/15 bg-white px-3.5 py-1.5 text-sm font-medium transition-colors hover:border-[#c9677e] aria-pressed:border-[#3b1f2e] aria-pressed:bg-[#3b1f2e] aria-pressed:text-white ${FOCUS}`;
export const TAG = 'rounded-full bg-[#fbeff0] px-2.5 py-0.5 text-xs font-medium text-[#5a3a4b]';
export const BTN = `inline-flex min-h-[2.75rem] items-center justify-center gap-2 rounded-full bg-gradient-to-br from-[#c9677e] to-[#a94560] px-5 py-2.5 font-semibold text-white shadow-[0_6px_18px_rgba(201,103,126,.3)] transition-transform hover:-translate-y-0.5 ${FOCUS}`;
export const BTN_ROSE = `inline-flex min-h-[2.75rem] items-center justify-center gap-2 rounded-full bg-[#f28ab8] px-8 py-3.5 font-semibold text-[#150720] transition-transform hover:-translate-y-0.5 ${FOCUS_DARK}`;
export const ICON_BTN = `grid h-11 w-11 flex-none place-items-center rounded-full border border-[#3b1f2e]/15 bg-white text-[#3b1f2e] transition-colors hover:border-[#c9677e] aria-pressed:border-[#c9677e] aria-pressed:text-[#c9677e] ${FOCUS}`;
export const FOCUS_RING = FOCUS;
export const FOCUS_RING_DARK = FOCUS_DARK;

// The lash and makeup drawings read these two colours from CSS variables.
export const ART_VARS = { '--ink': '59 31 46', '--surface': '255 255 255' };