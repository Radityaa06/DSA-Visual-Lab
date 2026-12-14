import { createTheme } from "@mui/material/styles";

export const theme = createTheme({
  palette: {
    mode: "light",
    primary: { main: "#5146e5", dark: "#3d35b8", light: "#eeedff" },
    secondary: { main: "#0f766e" },
    background: { default: "#f6f7fb", paper: "#ffffff" },
    text: { primary: "#172033", secondary: "#647086" },
    divider: "#e8ebf2",
    error: { main: "#bd3434" },
  },
  shape: { borderRadius: 16 },
  typography: {
    fontSize: 16,
    fontFamily: '"Inter", "Segoe UI", Roboto, Arial, sans-serif',
    h1: { fontSize: "clamp(2rem, 4vw, 2.8rem)", fontWeight: 750, letterSpacing: "-0.045em" },
    h2: { fontSize: "1.625rem", fontWeight: 700, letterSpacing: "-0.025em" },
    h3: { fontSize: "1.1875rem", fontWeight: 700 },
    body1: { fontSize: "1.0625rem", lineHeight: 1.55 },
    body2: { fontSize: "0.9375rem", lineHeight: 1.5 },
    caption: { fontSize: "0.8125rem", lineHeight: 1.45 },
    button: { fontSize: "0.9375rem", textTransform: "none", fontWeight: 650 },
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: { borderRadius: 12, paddingInline: 18, minHeight: 42 },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: { border: "1px solid #e8ebf2", boxShadow: "0 8px 24px rgba(24, 35, 67, 0.045)" },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: { borderRadius: 12, backgroundColor: "#fff" },
      },
    },
  },
});
