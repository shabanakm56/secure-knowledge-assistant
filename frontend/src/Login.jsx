import { useState } from "react";
import { login, register } from "./api.js";

export default function Login({ onLogin, notice }) {
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (creating && password !== confirm) {
      setError("The passwords don't match. Type them again.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      if (creating) await register(name.trim(), email, password);
      await login(email, password);
      await onLogin();
    } catch (problem) {
      setError(problem.message);
      setBusy(false);
    }
  }

  const message = error || notice;

  return (
    <div className="login">
      <section className="demo" aria-label="How access works">
        <strong className="brand">Knowledge Assistant</strong>
        <h2>Same question. The answer depends on who's asking.</h2>
        <p className="demo-question">When are staff salaries paid?</p>
        <div className="demo-answers">
          <div className="demo-card" data-role="student">
            <h3>Student</h3>
            <p>I don't know. I couldn't find this in the documents you can access.</p>
          </div>
          <div className="demo-card" data-role="staff">
            <h3>Staff</h3>
            <p>On the last working day of each month.</p>
            <span className="source">Salary policy</span>
          </div>
        </div>
      </section>

      <section className="login-form">
        <form onSubmit={submit}>
          <h1>{creating ? "Create your account" : "Log in"}</h1>
          {creating && (
            <label>
              Full name
              <input required maxLength={80} pattern=".*\S.*" title="Enter your full name"
                autoComplete="name" value={name}
                onChange={(event) => setName(event.target.value)} />
            </label>
          )}
          <label>
            Email
            <input type="email" autoComplete="email" required value={email}
              onChange={(event) => setEmail(event.target.value)} />
          </label>
          <label>
            Password
            <input type="password" required maxLength={128}
              minLength={creating ? 8 : undefined}
              autoComplete={creating ? "new-password" : "current-password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)} />
          </label>
          {creating && (
            <label>
              Confirm password
              <input type="password" required maxLength={128} autoComplete="new-password"
                value={confirm} onChange={(event) => setConfirm(event.target.value)} />
            </label>
          )}
          {creating && <p className="hint">Use at least 8 characters. New accounts start as student.</p>}
          {message && <p className="error" role="alert">{message}</p>}
          <button className="primary" disabled={busy}>
            {busy ? "Please wait…" : creating ? "Create account" : "Log in"}
          </button>
        </form>
        <p className="switch">
          {creating ? "Already have an account?" : "New here?"}{" "}
          <button className="link" onClick={() => { setCreating(!creating); setConfirm(""); setError(""); }}>
            {creating ? "Log in" : "Create an account"}
          </button>
        </p>
        {!creating && (
          <p className="hint">Forgot your password? Contact your administrator.</p>
        )}
      </section>
    </div>
  );
}
