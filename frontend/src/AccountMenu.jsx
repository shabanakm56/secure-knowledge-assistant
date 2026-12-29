import { useEffect, useRef, useState } from "react";

export default function AccountMenu({ user, onSettings, onLogout }) {
  const [open, setOpen] = useState(false);
  const menu = useRef(null);
  const button = useRef(null);

  // Close when the person clicks somewhere else or presses Escape.
  useEffect(() => {
    if (!open) return;
    const onClick = (event) => {
      if (!menu.current?.contains(event.target)) setOpen(false);
    };
    const onKey = (event) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="menu" ref={menu}>
      <button ref={button} aria-label="Account menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="who">{user.name || user.email}</span>
        <span className="role">{user.role}</span>
        <svg width="12" height="8" viewBox="0 0 12 8" aria-hidden="true">
          <path d="M1 1.5 6 6.5 11 1.5" fill="none" stroke="currentColor" strokeWidth="2" />
        </svg>
      </button>
      {open && (
        <div className="menu-panel">
          <p>
            <b>{user.name || "Name not provided"}</b>
            {user.email}
            <br />
            {user.department || "No department"}
          </p>
          <button onClick={() => { setOpen(false); onSettings(); }}>Account settings</button>
          <button onClick={onLogout}>Log out</button>
        </div>
      )}
    </div>
  );
}
