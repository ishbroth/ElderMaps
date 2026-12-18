import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import CarApp from './car/CarApp';
import { startNative } from './lib/native';
import { startAutoTranslate } from './lib/i18n';

void startNative();

// the car's screen (CarPlay, Android Auto) loads the app this way: just the map, fed by the phone app (see src/car/CarApp.tsx)
const carMode = new URLSearchParams(location.search).get('car') === '1';

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    {carMode ? <CarApp /> : <App />}
  </StrictMode>,
);

// the words of the app in the language of the phone (nothing happens on an English phone)
if (!carMode) window.setTimeout(() => startAutoTranslate(), 0);

// a long press on a picture, a piece of furniture or the map never opens the phone's own menu (copy, save image): the game uses the long press itself
document.addEventListener('contextmenu', (e) => {
  const t = e.target as HTMLElement | null;
  if (t && !/^(INPUT|TEXTAREA)$/.test(t.tagName) && t.closest?.('#root')) e.preventDefault();
});
