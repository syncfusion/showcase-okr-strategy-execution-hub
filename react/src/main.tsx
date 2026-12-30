import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { registerLicense } from '@syncfusion/ej2-base'; // transitive: never add ej2-base to package.json
import { App } from './app/App.tsx';
import { basename } from './app/basePath.ts';
import { store } from './app/session.tsx';
import { ThemeProvider } from './app/theme.tsx';
import './styles/index.css';

const licenseKey = import.meta.env.VITE_SYNCFUSION_LICENSE_KEY;
if (licenseKey) registerLicense(licenseKey);
void store.load();

createRoot(document.getElementById('root')!).render(<BrowserRouter basename={basename}><ThemeProvider><App /></ThemeProvider></BrowserRouter>);
