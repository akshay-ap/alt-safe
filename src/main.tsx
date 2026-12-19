import { Alert, Box, Button, Stack } from "@mui/material";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Buffer } from "buffer";
import React from "react";
import ReactDOM from "react-dom/client";
import { WagmiProvider } from "wagmi";

import App from "./App.tsx";
import { ClearDataButton } from "./components/AppSettings.tsx";
import ErrorBoundary from "./components/common/ErrorBoundary.tsx";
import AppThemeProvider from "./theme/AppThemeProvider.tsx";
import { config } from "./wagmi.ts";

import "./index.css";

(globalThis as typeof globalThis & { Buffer: typeof Buffer }).Buffer = Buffer;

const queryClient = new QueryClient();

// Outside every provider, so a crash in any of them (e.g. on damaged stored data) still leaves a way out.
const crashScreen = (
  <AppThemeProvider>
    <Box sx={{ maxWidth: 640, mx: "auto", mt: 8, px: 2 }}>
      <Stack spacing={2}>
        <Alert severity="error">
          Something went wrong and the app could not be shown. Reload to try again. If it keeps happening, data saved in
          this browser may be damaged: clearing it removes saved Safes, drafts and the address book.
        </Alert>
        <Button variant="contained" onClick={() => window.location.reload()} sx={{ alignSelf: "flex-start" }}>
          Reload
        </Button>
        <ClearDataButton />
      </Stack>
    </Box>
  </AppThemeProvider>
);

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Root element not found. Make sure your HTML includes a div with id='root'.");
}

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <ErrorBoundary fallback={crashScreen}>
      <WagmiProvider config={config as any}>
        <QueryClientProvider client={queryClient}>
          <App />
        </QueryClientProvider>
      </WagmiProvider>
    </ErrorBoundary>
  </React.StrictMode>,
);
