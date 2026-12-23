import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import { theme } from "./shared/ui/theme";
import "./styles/index.css";
import "./features/transactions/detail-layout.css";
import "./features/home/home-dashboard.css";

const rootElement = document.getElementById("root");
if (!rootElement) throw new Error("App root element is missing.");
const root = createRoot(rootElement);

void import("./app/App.tsx")
  .then(({ default: App }) => {
    root.render(
      <StrictMode>
        <ThemeProvider theme={theme}><App /></ThemeProvider>
      </StrictMode>,
    );
  })
  .catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    root.render(
      <main style={{ maxWidth: 640, margin: "4rem auto", padding: "1rem" }}>
        <h1>MeownTracker setup needed</h1>
        <p>{message}</p>
        <p>See the setup guide for your Firebase project and config file.</p>
      </main>,
    );
  });
