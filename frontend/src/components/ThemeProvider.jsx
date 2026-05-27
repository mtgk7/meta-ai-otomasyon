'use client';

/**
 * ThemeProvider.jsx
 *
 * Açık/koyu tema yönetimi:
 *  - localStorage'dan seçimi okur, sayfa yenilenince hatırlar
 *  - document.documentElement üzerinde 'dark' class'ını toggle eder
 *  - useTheme() hook'u ile herhangi bir child bileşene tema erişimi sağlar
 *
 * Hydration flash'ını önlemek için layout.js'e ayrıca bir <script> eklenir;
 * o script React mount'undan ÖNCE çalışır ve doğru class'ı başlatır.
 */

import { createContext, useContext, useEffect, useState } from 'react';

const ThemeCtx = createContext({ theme: 'dark', isDark: true, toggle: () => {} });

export function ThemeProvider({ children }) {
  // Başlangıç değeri: layout script'in DOM'a uyguladığı durum
  const [theme, setTheme] = useState('dark');

  useEffect(() => {
    // Hydration sonrası DOM'daki gerçek değeri oku (layout script ayarladı)
    const isDark = document.documentElement.classList.contains('dark');
    setTheme(isDark ? 'dark' : 'light');
  }, []);

  const toggle = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    document.documentElement.classList.toggle('dark', next === 'dark');
    try { localStorage.setItem('theme', next); } catch (_) {}
  };

  return (
    <ThemeCtx.Provider value={{ theme, isDark: theme === 'dark', toggle }}>
      {children}
    </ThemeCtx.Provider>
  );
}

/** Herhangi bir Client Component'ta temaya erişmek için */
export const useTheme = () => useContext(ThemeCtx);
