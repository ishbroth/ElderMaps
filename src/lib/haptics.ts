// The buzz of the phone when a blow lands or is taken: a switch the person can turn off. In the apps it is the phone's own haptics; on the web, a short vibration where the browser allows it.

import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { isNative } from './native';

const KEY = 'eldermaps:haptics';

export const hapticsAvailable = (): boolean => isNative() || (typeof navigator !== 'undefined' && 'vibrate' in navigator);
export function hapticsEnabled(): boolean {
  if (!hapticsAvailable()) return false;
  try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; }
}
export function setHapticsEnabled(on: boolean): void {
  try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* fine */ }
}

/** A short buzz: light when you strike, heavier when you are struck; a tap for a button, a double pulse for good news (signing in, a find, an arrival) and a long one for a warning. */
export function buzz(kind: 'hit' | 'hurt' | 'tap' | 'success' | 'warn'): void {
  if (!hapticsEnabled()) return;
  if (isNative()) {
    if (kind === 'success') void Haptics.notification({ type: NotificationType.Success }).catch(() => undefined);
    else if (kind === 'warn') void Haptics.notification({ type: NotificationType.Warning }).catch(() => undefined);
    else void Haptics.impact({ style: kind === 'hurt' ? ImpactStyle.Heavy : kind === 'tap' ? ImpactStyle.Medium : ImpactStyle.Light }).catch(() => undefined);
  } else navigator.vibrate?.(kind === 'hurt' ? 60 : kind === 'success' ? [18, 40, 28] : kind === 'warn' ? [50, 40, 50] : kind === 'tap' ? 12 : 20);
}
