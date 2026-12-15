// "Discovered: ..." for when the app is in a pocket: the page's toast cannot be seen then, so the phone's own notification says it (a place found, and any septims it gave).
// Only in the app (the browser's Notification API does not exist in an iPhone's web view, and a page that is closed finds nothing anyway).
import { LocalNotifications } from '@capacitor/local-notifications';
import { isNative } from './native';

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
    await LocalNotifications.schedule({ notifications: [{ id: Math.floor(Date.now() % 2_000_000_000), title, body }] });
  } catch { /* nothing more to do */ }
}
