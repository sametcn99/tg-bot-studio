import type { ReactElement, ReactNode } from 'react';
import CssBaseline from '@mui/material/CssBaseline';
import { ThemeProvider, useColorScheme } from '@mui/material/styles';
import { studioTheme } from './studioTheme';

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
