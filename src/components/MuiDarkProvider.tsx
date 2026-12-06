"use client";

import { ThemeProvider, createTheme } from "@mui/material";

// One dark MUI theme for every form, menu, dialog and table on the site.
// index.css already paints the dark page, so no CssBaseline is needed.
const theme = createTheme({
  palette: {
    mode: "dark",
    primary: { main: "#F5B83D", light: "#FFCB5C", dark: "#C98D14", contrastText: "#1A1200" },
    secondary: { main: "#F5F3EE", contrastText: "#0A0A0A" },
    background: { default: "#0A0A0A", paper: "#151515" },
    text: { primary: "#F5F3EE", secondary: "#A3A09A", disabled: "#6E6B66" },
    divider: "rgba(245, 243, 238, 0.1)",
    error: { main: "#F87171" },
    success: { main: "#34D399" },
  },
  shape: { borderRadius: 14 },
  typography: {
    fontFamily: "var(--font-geist), ui-sans-serif, system-ui, sans-serif",
    button: { textTransform: "none", fontWeight: 600 },
  },
  components: {
    MuiPaper: { styleOverrides: { root: { backgroundImage: "none" } } },
    MuiButton: {
      styleOverrides: { root: { borderRadius: 999, boxShadow: "none" } },
      defaultProps: { disableElevation: true },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          backgroundColor: "#0A0A0A",
          "& fieldset": { borderColor: "rgba(245, 243, 238, 0.12)" },
          "&:hover fieldset": { borderColor: "rgba(245, 243, 238, 0.25)" },
          "&.Mui-focused fieldset": { borderColor: "#F5B83D" },
        },
      },
    },
    MuiDialog: {
      styleOverrides: { paper: { border: "1px solid rgba(245, 243, 238, 0.1)", borderRadius: 24 } },
    },
    MuiMenu: {
      styleOverrides: { paper: { border: "1px solid rgba(245, 243, 238, 0.1)" } },
    },
    MuiTableCell: {
      styleOverrides: { root: { borderColor: "rgba(245, 243, 238, 0.08)" } },
    },
  },
});

export default function MuiDarkProvider({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider theme={theme}>
      {children}
    </ThemeProvider>
  );
}
