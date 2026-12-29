import { useEffect, useState } from "react";
import { deletePerson, getPeople, resetPassword, updatePerson } from "./api.js";

export default function People({ me, departments, onError }) {
  const [people, setPeople] = useState(null);
  const [search, setSearch] = useState("");
  const [saved, setSaved] = useState("");
  const [error, setError] = useState("");
  const [temporary, setTemporary] = useState(null);

  useEffect(() => {
    getPeople().then(setPeople).catch((problem) => onError(problem, setError));
  }, [onError]);

  async function change(person, update) {
    const next = { ...person, ...update };
    const show = (row) =>
      setPeople((list) => list.map((item) => (item.id === row.id ? row : item)));
    show(next);
    setSaved("");
    setError("");
    try {
      await updatePerson(next.id, next.role, next.department);
      setSaved(`Access updated for ${next.name || next.email}.`);
    } catch (problem) {
      show(person);
      onError(problem, setError);
    }
  }

  async function reset(person) {
    const who = person.name || person.email;
    if (!window.confirm(`Reset the password for ${who}? Their current password will stop working.`)) return;
    setSaved("");
    setError("");
    try {
      const reply = await resetPassword(person.id);
      setTemporary({ who, password: reply.temporary_password });
    } catch (problem) {
      onError(problem, setError);
    }
  }

  async function remove(person) {
    const who = person.name || person.email;
    if (!window.confirm(`Delete the account for ${who}? This can't be undone.`)) return;
    setSaved("");
    setError("");
    try {
      await deletePerson(person.id);
      setPeople((list) => list.filter((item) => item.id !== person.id));
      setSaved(`Deleted the account for ${who}.`);
    } catch (problem) {
      onError(problem, setError);
    }
  }

  const words = search.trim().toLowerCase();
  const shown = people?.filter((person) =>
    `${person.name} ${person.email}`.toLowerCase().includes(words)
  );

  return (
    <section className="people">
      <h1>User management</h1>
      <p className="hint">
        Assign a role and department to each user. Changes apply immediately.
      </p>
      <input type="search" aria-label="Search users" placeholder="Search by name or email"
        value={search} onChange={(event) => setSearch(event.target.value)} />
      {error ? <p className="error" role="alert">{error}</p>
        : <p className="success" role="status">{saved}</p>}
      {temporary && (
        <div className="temporary" role="status">
          <p>
            Temporary password for {temporary.who}: <code>{temporary.password}</code>
          </p>
          <p className="hint">
            It is shown only once. Give it to them privately, and ask them to change it in
            Account settings.
          </p>
          <button className="quiet" onClick={() => setTemporary(null)}>Done</button>
        </div>
      )}
      {!people && !error && <p>Loading users…</p>}
      {shown?.length === 0 && <p>No users match your search.</p>}
      <ul>
        {shown?.map((person) => (
          <li key={person.id}>
            <div>
              <b>{person.name || "Name not provided"}</b>
              <span>{person.email}</span>
              {person.id !== me.id && (
                <span className="actions">
                  <button className="link" aria-label={`Reset password for ${person.email}`}
                    onClick={() => reset(person)}>Reset password</button>
                  <button className="link warn" aria-label={`Delete ${person.email}`}
                    onClick={() => remove(person)}>Delete user</button>
                </span>
              )}
            </div>
            <select aria-label={`Role for ${person.email}`} value={person.role}
              disabled={person.id === me.id}
              onChange={(event) => change(person, { role: event.target.value })}>
              <option value="student">Student</option>
              <option value="staff">Staff</option>
              <option value="admin">Administrator</option>
            </select>
            <select aria-label={`Department for ${person.email}`} value={person.department || ""}
              onChange={(event) => change(person, { department: event.target.value || null })}>
              <option value="">No department</option>
              {departments.map((item) => <option key={item}>{item}</option>)}
            </select>
          </li>
        ))}
      </ul>
    </section>
  );
}
