// A little "+4 XP" wherever experience is earned: anything may call showXp, and the popups (src/XpPop.tsx) float up and fade.

export const XP_EVENT = 'eldermaps:xp';

/** Shows the experience just earned (nothing for zero). */
export function showXp(points: number): void {
  if (!(points > 0) || typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(XP_EVENT, { detail: points }));
}

/** How a number of points reads: whole when it is whole, a tenth when it is not. */
export const xpText = (points: number): string => `+${Number.isInteger(points) ? points : points.toFixed(1)} XP`;
