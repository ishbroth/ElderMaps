import { isNative, openExternal, platform } from './lib/native';

/** Remembers that the invitation was shown (it is shown once, on this device). */
export const PROMO_KEY = 'eldermaps:promo-wastelandmaps';
const WM_SITE = 'https://wastelandmaps.com';
const WM_APP_STORE = 'https://apps.apple.com/us/iphone/search?term=WastelandMaps';
const WM_PLAY_STORE = 'https://play.google.com/store/apps/details?id=com.wasteland.app';
/** Where the picture leads: the website for someone on the website, the store of their phone for someone in the app. */
const target = (): string => (!isNative() ? WM_SITE : platform() === 'android' ? WM_PLAY_STORE : WM_APP_STORE);

/** After the first level: an invitation to the other world, the one with the post-apocalypse. */
export default function CrossPromo({ onClose }: { onClose: () => void }) {
  const BASE = import.meta.env.BASE_URL;
  return (
    <div className="em-promo" role="dialog" aria-label="Another world" onClick={onClose}>
      <div className="em-promo-card" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="em-promo-x" aria-label="Close" onClick={onClose}>×</button>
        <h3>Enjoying this Realm?</h3>
        <p>Across the Planes of Oblivion Lies Another Mortal World, a Post-Apocalyptic Wasteland to Wander...</p>
        <button type="button" className="em-promo-go" aria-label="WastelandMaps" onClick={() => { void openExternal(target()); onClose(); }}>
          <img src={`${BASE}promo/wm-icon.webp`} alt="WastelandMaps" draggable={false} />
        </button>
        <small>Tap the vault</small>
      </div>
    </div>
  );
}
