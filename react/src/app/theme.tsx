import { createContext, use, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import darkUrl from '@syncfusion/ej2-tailwind3-dark-theme/styles/tailwind3-dark.css?url';
import lightUrl from '@syncfusion/ej2-tailwind3-theme/styles/tailwind3.css?url';
import type { AppTheme } from '../styles/palette.ts';

const KEY = 'okr-strategy-execution-hub-theme', LINK_ID = 'syncfusion-theme';
const initial = (): AppTheme => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');

/** Loads the new bundle beside the old one, then swaps, so no control is ever unstyled. */
function swapStylesheet(theme: AppTheme): Promise<HTMLLinkElement> {
  return new Promise(resolve => {
    const link = document.createElement('link');
    link.rel = 'stylesheet'; link.href = theme === 'dark' ? darkUrl : lightUrl;
    link.onload = link.onerror = () => resolve(link);
    document.head.prepend(link);
  });
}
interface ThemeValue { theme: AppTheme; ready: boolean; toggle: () => void }
const ThemeContext = createContext<ThemeValue>({ theme: 'light', ready: false, toggle: () => {} });
export const useTheme = (): ThemeValue => use(ThemeContext);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [wanted, setWanted] = useState(initial), [theme, setTheme] = useState(initial), [ready, setReady] = useState(false);
  const latest = useRef(wanted);
  latest.current = wanted;
  useEffect(() => {
    void swapStylesheet(wanted).then(link => {
      if (latest.current !== wanted) { link.remove(); return; }
      document.getElementById(LINK_ID)?.remove();
      link.id = LINK_ID;
      document.documentElement.dataset.theme = wanted;
      setTheme(wanted); setReady(true);
    });
  }, [wanted]);
  const toggle = useCallback(() => {
    const next = latest.current === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(KEY, next); } catch { /* the choice just is not remembered */ }
    setWanted(next);
  }, []);
  return <ThemeContext value={{ theme, ready, toggle }}>{children}</ThemeContext>;
}
