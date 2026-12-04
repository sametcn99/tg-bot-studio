import { useEffect, type ReactElement, type ReactNode } from 'react';
import CssBaseline from '@mui/material/CssBaseline';
import { ThemeProvider, useColorScheme } from '@mui/material/styles';
import { studioTheme } from './studioTheme';
import { getOperatorWebApp, isOperatorWebApp, telegramThemeHex } from './telegram/operator-webapp';

function TelegramColorScheme() {
  const { setMode } = useColorScheme();
  useEffect(() => {
    if (!isOperatorWebApp()) return;
    const app = getOperatorWebApp();
    if (!app) return;
    const sync = () => {
      if (app.colorScheme === 'dark' || app.colorScheme === 'light') setMode(app.colorScheme);
      const background = telegramThemeHex(app.themeParams?.bg_color);
      const panel = telegramThemeHex(app.themeParams?.secondary_bg_color);
      try {
        if (background) {
          app.setHeaderColor?.(background);
          app.setBackgroundColor?.(background);
        }
        if (panel) app.setBottomBarColor?.(panel);
      } catch {
        // Older clients may omit or reject color updates.
      }
    };
    sync();
    app.onEvent?.('themeChanged', sync);
    return () => app.offEvent?.('themeChanged', sync);
  }, [setMode]);
  return null;
}

export function StudioThemeProvider({ children }: { children: ReactNode }): ReactElement {
  return (
    <ThemeProvider
      theme={studioTheme}
      defaultMode="dark"
      modeStorageKey="studio-theme-mode"
      forceThemeRerender
      disableTransitionOnChange
      noSsr
    >
      <CssBaseline enableColorScheme />
      <TelegramColorScheme />
      {children}
    </ThemeProvider>
  );
}

export function useThemeMode() {
  const { mode, systemMode, setMode } = useColorScheme();
  const activeMode = (mode === 'system' ? systemMode : mode) ?? 'dark';
  return {
    mode: activeMode,
    toggle: () => setMode(activeMode === 'dark' ? 'light' : 'dark'),
  };
}
