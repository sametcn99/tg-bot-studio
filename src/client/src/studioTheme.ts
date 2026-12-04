import { alpha, createTheme } from '@mui/material/styles';
import type { Theme } from '@mui/material/styles';

declare module '@mui/material/styles' {
  interface CssThemeVariables {
    enabled: true;
  }
}

const zinc = {
  50: '#fafafa',
  100: '#f4f4f5',
  200: '#e4e4e7',
  300: '#d4d4d8',
  400: '#a1a1aa',
  500: '#71717a',
  600: '#52525b',
  700: '#3f3f46',
  800: '#27272a',
  900: '#18181b',
  950: '#09090b',
} as const;
const radius = 8;
const neutral = { ...zinc, A100: zinc[100], A200: zinc[200], A400: zinc[400], A700: zinc[700] };

const isDark = (theme: Theme) => theme.palette.mode === 'dark';
const focusColor = (theme: Theme) => (isDark(theme) ? zinc[300] : zinc[500]);
const strongBorder = (theme: Theme) => (isDark(theme) ? zinc[700] : zinc[400]);
const mutedSurface = (theme: Theme) => (isDark(theme) ? zinc[900] : zinc[100]);
const focusRing = (theme: Theme) => `0 0 0 3px ${alpha(focusColor(theme), 0.25)}`;
const outlinedSurface = (theme: Theme) => ({
  backgroundColor: theme.palette.background.paper,
  backgroundImage: 'none',
  border: `1px solid ${theme.palette.divider}`,
});

export const studioTheme = createTheme({
  cssVariables: { colorSchemeSelector: 'data' },
  defaultColorScheme: 'dark',
  colorSchemes: {
    light: {
      palette: {
        primary: { main: zinc[900], light: zinc[700], dark: zinc[950], contrastText: zinc[50] },
        secondary: { main: zinc[100], light: zinc[50], dark: zinc[200], contrastText: zinc[950] },
        error: { main: '#dc2626' },
        warning: { main: '#a16207' },
        info: { main: '#1d4ed8' },
        success: { main: '#15803d' },
        background: { default: '#ffffff', paper: '#ffffff' },
        text: { primary: zinc[950], secondary: zinc[600], disabled: zinc[500] },
        divider: zinc[200],
        grey: neutral,
        action: { hover: zinc[100], selected: zinc[200], focus: zinc[100] },
      },
    },
    dark: {
      palette: {
        primary: { main: zinc[50], light: zinc[100], dark: zinc[200], contrastText: zinc[950] },
        secondary: { main: zinc[800], light: zinc[700], dark: zinc[900], contrastText: zinc[50] },
        error: { main: '#ef4444' },
        warning: { main: '#f59e0b' },
        info: { main: '#60a5fa' },
        success: { main: '#22c55e' },
        background: { default: zinc[950], paper: zinc[950] },
        text: { primary: zinc[200], secondary: zinc[400], disabled: zinc[600] },
        divider: zinc[800],
        grey: neutral,
        action: { hover: zinc[900], selected: zinc[800], focus: zinc[800] },
      },
    },
  },
  typography: {
    fontFamily:
      "'Inter Variable', Inter, Roboto, 'Helvetica Neue', Arial, 'Noto Sans', 'Apple Color Emoji', 'Segoe UI Emoji', 'Segoe UI Symbol', sans-serif",
    h6: { fontWeight: 700, letterSpacing: '-0.01em' },
    subtitle2: { fontWeight: 600 },
    button: { textTransform: 'none', fontWeight: 500, letterSpacing: '-0.01em' },
  },
  shape: { borderRadius: radius },
  components: {
    MuiCssBaseline: {
      styleOverrides: (theme) => ({
        ':root': { '--studio-focus': focusColor(theme) },
        '::selection': {
          backgroundColor: focusColor(theme),
          color: isDark(theme) ? zinc[950] : zinc[50],
        },
      }),
    },
    MuiPaper: { styleOverrides: { root: { backgroundImage: 'none' } } },
    MuiCard: {
      defaultProps: { elevation: 0 },
      styleOverrides: { root: ({ theme }) => outlinedSurface(theme) },
    },
    MuiDivider: {
      styleOverrides: { root: ({ theme }) => ({ borderColor: theme.palette.divider }) },
    },
    MuiAppBar: {
      defaultProps: { color: 'default', elevation: 0 },
      styleOverrides: {
        colorDefault: ({ theme }) => ({
          backgroundColor: theme.palette.background.paper,
          color: theme.palette.text.primary,
          borderBottom: `1px solid ${theme.palette.divider}`,
        }),
      },
    },
    MuiButtonBase: {
      defaultProps: { disableRipple: true },
      styleOverrides: {
        root: ({ theme }) => ({
          '&.Mui-focusVisible': { outline: `2px solid ${focusColor(theme)}`, outlineOffset: 2 },
        }),
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true, size: 'medium' },
      styleOverrides: {
        root: {
          borderRadius: radius,
          textTransform: 'none',
          fontWeight: 500,
        },
        sizeSmall: { minHeight: 36, paddingInline: 14 },
        sizeMedium: { minHeight: 40, paddingInline: 16 },
        sizeLarge: { minHeight: 44, paddingInline: 20 },
        contained: ({ theme, ownerState }) => ({
          ...(ownerState.color === 'primary' && {
            '&:hover': { backgroundColor: isDark(theme) ? zinc[200] : zinc[800] },
            '&:active': { filter: 'brightness(0.98)' },
          }),
          ...(ownerState.color === 'secondary' && {
            '&:hover': { backgroundColor: isDark(theme) ? zinc[700] : zinc[200] },
            '&:active': { filter: 'brightness(1.05)' },
          }),
        }),
        outlined: ({ theme, ownerState }) =>
          ownerState.color === 'primary' || ownerState.color === 'secondary'
            ? {
                color: theme.palette.text.primary,
                borderColor: theme.palette.divider,
                '&:hover': {
                  borderColor: strongBorder(theme),
                  backgroundColor: theme.palette.action.selected,
                },
              }
            : {},
        text: ({ theme, ownerState }) =>
          ownerState.color === 'primary' || ownerState.color === 'secondary'
            ? {
                color: theme.palette.text.primary,
                '&:hover': { backgroundColor: theme.palette.action.hover },
              }
            : {},
      },
    },
    MuiIconButton: {
      styleOverrides: {
        root: ({ theme, ownerState }) => ({
          borderRadius: radius,
          ...(ownerState.color === 'default' && { color: theme.palette.text.primary }),
          '&:hover': { backgroundColor: theme.palette.action.hover },
        }),
      },
    },
    MuiInputLabel: {
      styleOverrides: {
        root: ({ theme }) => ({
          color: theme.palette.text.secondary,
          '&.Mui-focused:not(.Mui-error)': { color: focusColor(theme) },
        }),
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: ({ theme }) => ({
          borderRadius: radius,
          backgroundColor: 'transparent',
          '&:hover:not(.Mui-error, .Mui-disabled) .MuiOutlinedInput-notchedOutline': {
            borderColor: strongBorder(theme),
          },
          '&.Mui-focused:not(.Mui-error) .MuiOutlinedInput-notchedOutline': {
            borderColor: focusColor(theme),
            borderWidth: 1,
          },
          '&.Mui-focused': { boxShadow: focusRing(theme) },
        }),
        notchedOutline: ({ theme }) => ({ borderColor: theme.palette.divider }),
        input: { paddingInline: 12 },
      },
    },
    MuiFilledInput: {
      styleOverrides: {
        root: ({ theme }) => ({
          borderRadius: radius,
          backgroundColor: mutedSurface(theme),
          '&:hover, &.Mui-focused': { backgroundColor: mutedSurface(theme) },
          '&.Mui-focused': { boxShadow: focusRing(theme) },
        }),
      },
    },
    MuiTextField: { defaultProps: { variant: 'outlined', size: 'small', fullWidth: true } },
    MuiPopover: {
      styleOverrides: { paper: ({ theme }) => outlinedSurface(theme) },
    },
    MuiMenu: {
      styleOverrides: { paper: ({ theme }) => outlinedSurface(theme) },
    },
    MuiDialog: {
      styleOverrides: { paper: ({ theme }) => ({ ...outlinedSurface(theme), borderRadius: 12 }) },
    },
    MuiChip: {
      styleOverrides: {
        root: ({ theme, ownerState }) => ({
          borderRadius: radius,
          ...(ownerState.color === 'default' && {
            borderColor: theme.palette.divider,
            backgroundColor: mutedSurface(theme),
            color: theme.palette.text.primary,
          }),
        }),
      },
    },
    MuiTooltip: {
      styleOverrides: {
        tooltip: ({ theme }) => ({
          borderRadius: radius,
          border: `1px solid ${theme.palette.divider}`,
          backgroundColor: mutedSurface(theme),
          color: theme.palette.text.primary,
        }),
        arrow: ({ theme }) => ({ color: mutedSurface(theme) }),
      },
    },
    MuiAlert: { styleOverrides: { root: { borderRadius: radius } } },
    MuiSnackbarContent: {
      styleOverrides: {
        root: ({ theme }) => ({ ...outlinedSurface(theme), color: theme.palette.text.primary }),
      },
    },
    MuiTableCell: { styleOverrides: { head: { fontWeight: 600 } } },
    MuiToggleButton: { styleOverrides: { root: { textTransform: 'none' } } },
  },
});
