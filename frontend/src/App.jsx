import { useCallback, useEffect, useState } from "react";
import { getDocuments, getMe, hasToken, setToken } from "./api.js";
import Login from "./Login.jsx";
import Chat from "./Chat.jsx";
import Upload from "./Upload.jsx";

export default function App() {
  const [user, setUser] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [page, setPage] = useState("ask");
  const [loading, setLoading] = useState(hasToken());
  const [notice, setNotice] = useState("");

  const logout = useCallback((message = "") => {
    setToken(null);
    setUser(null);
    setDocuments([]);
    setPage("ask");
    setNotice(message);
  }, []);

  // Shows the error on the page, or logs out if the login has expired.
  const handleError = useCallback(
    (error, show) => {
      if (error.status === 401) logout("Your login has expired. Log in again.");
      else show(error.message);
    },
    [logout]
  );

  const loadAccount = useCallback(async () => {
    const [me, docs] = await Promise.all([getMe(), getDocuments()]);
    setDocuments(docs);
    setUser(me);
    setNotice("");
  }, []);

  useEffect(() => {
    if (!hasToken()) return;
    loadAccount()
      .catch((error) => handleError(error, setNotice))
      .finally(() => setLoading(false));
  }, [loadAccount, handleError]);

  if (loading) return <p className="loading">Loading your documents…</p>;
  if (!user) return <Login onLogin={loadAccount} notice={notice} />;

  return (
    <div className="app" data-role={user.role}>
      <header className="topbar">
        <strong className="brand">Knowledge Assistant</strong>
        {user.role === "admin" && (
          <nav aria-label="Pages">
            <button aria-current={page === "ask" ? "page" : undefined} onClick={() => setPage("ask")}>
              Ask
            </button>
            <button aria-current={page === "add" ? "page" : undefined} onClick={() => setPage("add")}>
              Add document
            </button>
          </nav>
        )}
        <span className="account">{user.email}</span>
        <span className="role">{user.role}</span>
        <button className="quiet" onClick={() => logout()}>Log out</button>
      </header>

      <aside className="shelf">
        <h2>What you can read</h2>
        <p>Your answers come only from these documents.</p>
        {documents.length > 0 ? (
          <ul>
            {documents.map((doc) => <li key={doc.id}>{doc.title}</li>)}
          </ul>
        ) : (
          <p className="empty">No documents have been shared with you yet.</p>
        )}
      </aside>

      <main>
        {/* Chat stays in place while hidden, so the conversation isn't lost. */}
        <div className="page" hidden={page !== "ask"}>
          <Chat documents={documents} onError={handleError} />
        </div>
        {page === "add" && user.role === "admin" && (
          <Upload
            onError={handleError}
            onUploaded={async () => setDocuments(await getDocuments())}
          />
        )}
      </main>
    </div>
  );
}
