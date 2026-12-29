import { useState } from "react";
import { uploadDocument } from "./api.js";

export default function Upload({ departments, onUploaded, onError }) {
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
      setDone(
        `Uploaded "${saved.title}". Access: ${saved.roles.join(", ")}` +
          (saved.department ? ` (${saved.department} only, plus administrators).` : ".")
      );
      await onUploaded();
    } catch (problem) {
      onError(problem, setError);
    }
    setBusy(false);
  }

  return (
    <section className="upload">
      <h1>Upload a document</h1>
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
          <legend>Access permissions</legend>
          <label className="check">
            <input type="checkbox" name="students_can_read" value="true" /> Students
          </label>
          <label className="check">
            <input type="checkbox" name="staff_can_read" value="true" /> Staff
          </label>
          <p className="hint">Administrators always have access.</p>
        </fieldset>
        <label>
          Department
          <select name="department">
            <option value="">All departments</option>
            {departments.map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        {done && <p className="success" role="status">{done}</p>}
        <button className="primary" disabled={busy}>{busy ? "Uploading…" : "Upload document"}</button>
      </form>
    </section>
  );
}
