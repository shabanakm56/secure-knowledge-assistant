import { useState } from "react";
import { changePassword, deleteAccount } from "./api.js";

export default function Account({ user, onBack, onDeleted, onError }) {
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submitPassword(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setError("");
    setDone("");
    if (data.get("next") !== data.get("confirm")) {
      setError("The new passwords don't match. Type them again.");
      return;
    }
    setBusy(true);
    try {
      await changePassword(data.get("current"), data.get("next"));
      form.reset();
      setDone("Your password has been changed.");
    } catch (problem) {
      onError(problem, setError);
    }
    setBusy(false);
  }

  async function submitDelete(event) {
    event.preventDefault();
    const password = new FormData(event.currentTarget).get("password");
    if (!window.confirm("Delete your account? This can't be undone.")) return;
    setDeleteError("");
    setBusy(true);
    try {
      await deleteAccount(password);
      onDeleted();
    } catch (problem) {
      setBusy(false);
      onError(problem, setDeleteError);
    }
  }

  return (
    <section className="settings">
      <button className="quiet" onClick={onBack}>Back to assistant</button>
      <h1>Account settings</h1>
      <p className="hint">{user.email}</p>

      <h2>Change password</h2>
      <form onSubmit={submitPassword}>
        <label>
          Current password
          <input name="current" type="password" required maxLength={128} autoComplete="current-password" />
        </label>
        <label>
          New password
          <input name="next" type="password" required minLength={8} maxLength={128} autoComplete="new-password" />
        </label>
        <label>
          Confirm new password
          <input name="confirm" type="password" required maxLength={128} autoComplete="new-password" />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        {done && <p className="success" role="status">{done}</p>}
        <button className="primary" disabled={busy}>Change password</button>
      </form>

      <h2>Delete account</h2>
      {user.role === "admin" ? (
        <p>Administrators can't delete their own account. Another administrator can do it.</p>
      ) : (
        <form onSubmit={submitDelete}>
          <p>This removes your name, email and password from the app.</p>
          <label>
            Your password
            <input name="password" type="password" required maxLength={128} autoComplete="current-password" />
          </label>
          {deleteError && <p className="error" role="alert">{deleteError}</p>}
          <button className="danger" disabled={busy}>Delete my account</button>
        </form>
      )}
    </section>
  );
}
