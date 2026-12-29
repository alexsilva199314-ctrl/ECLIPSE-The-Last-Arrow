import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

const isElectronDesktop =
  typeof navigator !== 'undefined' && /Electron/i.test(navigator.userAgent);

if (
  !isElectronDesktop &&
  typeof window !== 'undefined' &&
  (window.location.protocol === 'http:' || window.location.protocol === 'https:')
) {
  registerSW({ immediate: true });
}

createRoot(document.getElementById('root')!).render(<App />);
