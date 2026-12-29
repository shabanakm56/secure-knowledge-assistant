import { useEffect, useState } from "react";
import { getPeople, updatePerson } from "./api.js";

export default function People({ me, departments, onError }) {
  const [people, setPeople] = useState(null);
  const [search, setSearch] = useState("");
  const [saved, setSaved] = useState("");
  const [error, setError] = useState("");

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
      {!people && !error && <p>Loading users…</p>}
      {shown?.length === 0 && <p>No users match your search.</p>}
      <ul>
        {shown?.map((person) => (
          <li key={person.id}>
            <div>
              <b>{person.name || "Name not provided"}</b>
              <span>{person.email}</span>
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
