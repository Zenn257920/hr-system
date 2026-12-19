'use client';
import { useState, useEffect, useContext, createContext, type ReactNode } from 'react';
import { IconGlobe, IconMoon, IconSun } from './ui/icons';
import { labels } from '../lib/messages';
const Context = createContext({
  dark: false,
  my: false,
  t: (s: string) => s,
  change: (key: string) => {
    void key;
  },
});
export const usePrefs = () => useContext(Context);
export function Preferences({ children }: { children: ReactNode }) {
  const [dark, setDark] = useState(false),
    [my, setMy] = useState(false);
  useEffect(() => {
    setDark(localStorage.theme === 'dark');
    setMy(localStorage.language === 'my');
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.documentElement.lang = my ? 'my' : 'en';
  }, [dark, my]);
  useEffect(() => {
    const tab = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const panel = Array.from(document.querySelectorAll<HTMLElement>('[role=dialog]')).at(-1);
      if (!panel) return;
      const items = Array.from(
        panel.querySelectorAll<HTMLElement>(
          'button:not(:disabled),a[href],input:enabled,select:enabled,textarea:enabled,summary',
        ),
      ).filter((el) => el.offsetWidth && el.tabIndex >= 0);
      const destination = e.shiftKey ? items.at(-1) : items[0];
      if (
        destination &&
        (document.activeElement === (e.shiftKey ? items[0] : items.at(-1)) ||
          !panel.contains(document.activeElement))
      ) {
        e.preventDefault();
        destination.focus();
      }
    };
    document.addEventListener('keydown', tab);
    return () => document.removeEventListener('keydown', tab);
  }, []);
  function change(key: string) {
    if (key === 'theme') {
      localStorage.theme = dark ? 'light' : 'dark';
      setDark(!dark);
    } else {
      localStorage.language = my ? 'en' : 'my';
      setMy(!my);
    }
  }
  return (
    <Context.Provider
      value={{ dark, my, change, t: (s) => (my && Object.hasOwn(labels, s) ? labels[s] : s) }}
    >
      {children}
    </Context.Provider>
  );
}
export function Switches() {
  const { dark, my, change, t } = usePrefs();
  const btn =
    'flex shrink-0 whitespace-nowrap min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 text-slate-600 shadow-sm transition hover:border-primary/50 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 active:scale-95';
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        className={btn}
        onClick={() => change('theme')}
        aria-label={t(dark ? 'Switch to light mode' : 'Switch to dark mode')}
        aria-pressed={dark}
        title={t(dark ? 'Light mode' : 'Dark mode')}
      >
        {dark ? <IconSun size={18} /> : <IconMoon size={18} />}
      </button>
      <button
        type="button"
        className={btn}
        onClick={() => change('lang')}
        aria-label={t(my ? 'Switch language to English' : 'မြန်မာဘာသာသို့ ပြောင်းရန်')}
        title={t(my ? 'English' : 'မြန်မာ')}
      >
        <IconGlobe size={18} />
        <span className="text-xs font-bold leading-normal">{t(my ? 'EN' : 'မြ')}</span>
      </button>
    </div>
  );
}
