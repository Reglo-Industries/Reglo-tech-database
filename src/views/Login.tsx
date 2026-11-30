import { useEffect, useState, type FormEvent } from "react";
import { api, saveMessage } from "../api";
import type { SessionUser } from "../session";

export function Login({ onSuccess }: { onSuccess: (user: SessionUser) => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    document.title = "Sign in · Reglo Desk";
  }, []);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setPending(true);
    try {
      const body = await api<{ user: SessionUser }>("/api/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      onSuccess(body.user);
    } catch (reason) {
      setError(saveMessage(reason));
      setPending(false);
    }
  }

  return (
    <div className="login-screen">
      <form className="login-card" onSubmit={onSubmit} autoComplete="off">
        <p className="kicker">Reglo desk</p>
        <h1>Sign in</h1>
        <p className="page-sub">The technology register is limited to the super admin.</p>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <label className="field">
          <span>Mail ID</span>
          <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="username" required />
        </label>
        <label className="field">
          <span>Password</span>
          <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required />
        </label>
        <button type="submit" className="btn" disabled={pending}>
          {pending ? "Checking…" : "Enter the desk"}
        </button>
      </form>
    </div>
  );
}
