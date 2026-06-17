import { useState, useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "@/lib/query-client";
import { LoginPage } from "@/pages/LoginPage";
import { MainPage } from "@/pages/MainPage";
import { ThemePreview } from "@/pages/ThemePreview";
import { ImportPage } from "@/pages/ImportPage";
import { ThemeProvider } from "@/lib/theme-provider";

function AppRoutes() {
  const [authed, setAuthed] = useState<boolean | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    fetch("/api/sites", { signal: controller.signal })
      .then((r) => {
        setAuthed(r.ok);
      })
      .catch(() => setAuthed(false))
      .finally(() => clearTimeout(timeout));
    return () => { controller.abort(); clearTimeout(timeout); };
  }, []);

  if (authed === null) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
        Loading...
      </div>
    );
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/login"
          element={
            authed ? (
              <Navigate to="/" />
            ) : (
              <LoginPage onLogin={() => setAuthed(true)} />
            )
          }
        />
        <Route
          path="/themes"
          element={authed ? <ThemePreview /> : <Navigate to="/login" />}
        />
        <Route
          path="/import"
          element={authed ? <ImportPage /> : <Navigate to="/login" />}
        />
        <Route
          path="/*"
          element={
            authed ? <MainPage /> : <Navigate to="/login" />
          }
        />
      </Routes>
    </BrowserRouter>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AppRoutes />
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
