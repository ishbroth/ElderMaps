// "Discovered: ..." for when the app is in a pocket: the page's toast cannot be seen then, so the phone's own notification says it (a place found, and any septims it gave).
// Only in the app (the browser's Notification API does not exist in an iPhone's web view, and a page that is closed finds nothing anyway).
import { LocalNotifications } from '@capacitor/local-notifications';
import { isNative } from './native';
import { hapticsEnabled } from './haptics';

// With the phone in a pocket a notification is all there is to feel: it carries a tiny low thud (public/bump.wav, android res/raw/bump.wav), which is what makes a
// locked phone give a small tap. Turning the buzz off leaves the notification as it was.
let channel: Promise<void> | null = null;
async function bumped(): Promise<{ sound?: string; channelId?: string }> {
  if (!hapticsEnabled()) return {};
  channel ??= LocalNotifications.createChannel({ id: 'bump', name: 'Discoveries', importance: 3, vibration: true, sound: 'bump.wav' }).catch(() => undefined);   // (Android only: elsewhere it is refused, and nothing is lost)
  await channel;
  return { sound: 'bump.wav', channelId: 'bump' };
}

/** Asks for permission (once). True if notifications can be shown. */
export async function enableNotifications(): Promise<boolean> {
  if (!isNative()) return false;
  try {
    const current = await LocalNotifications.checkPermissions();
    if (current.display === 'granted') return true;
    return (await LocalNotifications.requestPermissions()).display === 'granted';
  } catch { return false; }
}

/** A system notification, if allowed and the app is not in front (the toast covers that case). */
export async function pushNotice(title: string, body: string): Promise<void> {
  if (!isNative() || !document.hidden) return;
  try {
    if ((await LocalNotifications.checkPermissions()).display !== 'granted') return;
    await LocalNotifications.schedule({ notifications: [{ id: Math.floor(Date.now() % 2_000_000_000), title, body, ...(await bumped()) }] });
  } catch { /* nothing more to do */ }
}
