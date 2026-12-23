import { createTheme } from "@mui/material/styles";

export const theme = createTheme({
  palette: { primary: { main: "#c81e1e" }, secondary: { main: "#111111" }, background: { default: "#f5f5f3", paper: "#ffffff" } },
  typography: { fontFamily: '"Varela Round", sans-serif', button: { textTransform: "none", fontFamily: '"Fredoka", sans-serif', fontWeight: 600 } },
  shape: { borderRadius: 12 },
  components: {
    MuiSelect: { defaultProps: { size: "small" }, styleOverrides: { root: { background: "#fff", fontSize: 14 }, select: { padding: "11px 14px" } } },
    MuiOutlinedInput: { styleOverrides: { notchedOutline: { borderColor: "#d0d0cb" } } },
    MuiMenu: { styleOverrides: { paper: { borderRadius: 16, border: "1px solid #e2e2de", boxShadow: "0 8px 32px #1111111a", marginTop: 6 } } },
    MuiMenuItem: { styleOverrides: { root: { fontSize: 14, minHeight: 42, margin: "2px 6px", borderRadius: 8, "&.Mui-selected": { background: "#fef08a" } } } },
    MuiSwitch: { defaultProps: { color: "secondary" } },
    MuiButton: { defaultProps: { disableElevation: true }, styleOverrides: { root: { borderRadius: 999 } } },
  },
});
