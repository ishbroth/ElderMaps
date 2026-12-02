// Keeps the phone's screen from going to sleep while a road is being followed (a map that blanks itself at a junction is no use). On a phone the app's own keep-awake is used; in a
// browser the screen wake lock where there is one.

import { KeepAwake } from '@capacitor-community/keep-awake';
import { isNative } from './native';

let lock: { release: () => Promise<void> } | null = null;

export async function keepScreenOn(on: boolean): Promise<void> {
  try {
    if (isNative()) {
      if (on) await KeepAwake.keepAwake(); else await KeepAwake.allowSleep();
      return;
    }
    const wl = (navigator as unknown as { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock;
    if (on && wl && !lock) lock = await wl.request('screen');
    else if (!on && lock) { await lock.release(); lock = null; }
  } catch { /* the phone would not say: the screen sleeps as usual */ }
}
