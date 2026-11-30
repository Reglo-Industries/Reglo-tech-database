import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/outfit/400.css";
import "@fontsource/outfit/500.css";
import "@fontsource/outfit/600.css";
import "@fontsource/newsreader/400.css";
import "@fontsource/newsreader/400-italic.css";
import "@fontsource/newsreader/500.css";
import "@fontsource/newsreader/600.css";
import "@fontsource/ibm-plex-mono/500.css";
import { api } from "./api";
import { App } from "./App";
import type { SessionUser } from "./session";
import { RegisterProvider } from "./store";
import { Login } from "./views/Login";
import "./styles.css";

function Root() {
  const [user, setUser] = useState<SessionUser | null | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    api<{ user: SessionUser | null }>("/api/session")
      .then((body) => {
        if (!cancelled) setUser(body.user);
      })
      .catch(() => {
        if (!cancelled) setUser(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (user === undefined) {
    return (
      <div className="app boot">
        <main className="main">
          <header className="hero">
            <div>
              <p className="kicker">Reglo desk</p>
              <h1>Opening the register</h1>
              <p className="page-sub">Checking your sign-in.</p>
            </div>
          </header>
        </main>
      </div>
    );
  }

  if (!user) return <Login onSuccess={setUser} />;

  return (
    <RegisterProvider>
      <App
        user={user}
        onSignOut={() => {
          void api("/api/logout", { method: "POST" }).finally(() => setUser(null));
        }}
      />
    </RegisterProvider>
  );
}

const root = document.getElementById("root");
if (!root) throw new Error("Root element missing");

createRoot(root).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);
