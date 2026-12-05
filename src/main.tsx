import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { startNative } from './lib/native';
import { startAutoTranslate } from './lib/i18n';

void startNative();

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// the words of the app in the language of the phone (nothing happens on an English phone)
window.setTimeout(() => startAutoTranslate(), 0);

// a long press on a picture, a piece of furniture or the map never opens the phone's own menu (copy, save image): the game uses the long press itself
document.addEventListener('contextmenu', (e) => {
  const t = e.target as HTMLElement | null;
  if (t && !/^(INPUT|TEXTAREA)$/.test(t.tagName) && t.closest?.('#root')) e.preventDefault();
});
