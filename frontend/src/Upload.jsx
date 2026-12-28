import { useState } from "react";
import { uploadDocument } from "./api.js";

export default function Upload({ onUploaded, onError }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setError("");
    setDone("");
    try {
      const saved = await uploadDocument(data);
      form.reset();
      setDone(`Added "${saved.title}". It can be read by: ${saved.roles.join(", ")}.`);
      await onUploaded();
    } catch (problem) {
      onError(problem, setError);
    }
    setBusy(false);
  }

  return (
    <section className="upload">
      <h1>Add a document</h1>
      <form onSubmit={submit}>
        <label>
          Title
          <input name="title" required maxLength={200} placeholder="Exam rules" />
        </label>
        <label>
          File
          <input name="file" type="file" accept=".pdf,.txt" required />
        </label>
        <p className="hint">PDF or TXT, up to 2 MB.</p>
        <fieldset>
          <legend>Who can read it?</legend>
          <label className="check">
            <input type="checkbox" name="students_can_read" value="true" /> Students
          </label>
          <label className="check">
            <input type="checkbox" name="staff_can_read" value="true" /> Staff
          </label>
          <p className="hint">Admins can always read it.</p>
        </fieldset>
        {error && <p className="error" role="alert">{error}</p>}
        {done && <p className="success" role="status">{done}</p>}
        <button className="primary" disabled={busy}>{busy ? "Adding…" : "Add document"}</button>
      </form>
    </section>
  );
}
