import { useCallback, useEffect, useState } from "react";
import { deleteDocument, getDepartments, getDocument, getDocuments, getMe, hasToken, setToken } from "./api.js";
import Login from "./Login.jsx";
import Chat from "./Chat.jsx";
import Upload from "./Upload.jsx";
import People from "./People.jsx";
import AccountMenu from "./AccountMenu.jsx";
import Account from "./Account.jsx";

export default function App() {
  const [user, setUser] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [page, setPage] = useState("ask");
  const [loading, setLoading] = useState(hasToken());
  const [notice, setNotice] = useState("");
  const [opened, setOpened] = useState(null);

  const logout = useCallback((message = "") => {
    setToken(null);
    setUser(null);
    setDocuments([]);
    setPage("ask");
    setOpened(null);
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
    const [me, docs, list] = await Promise.all([getMe(), getDocuments(), getDepartments()]);
    setDepartments(list);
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

  async function openDocument(doc) {
    setPage("read");
    setOpened({ id: doc.id, title: doc.title, text: "Opening…" });
    // Ignore a slow reply if another document was opened meanwhile.
    const show = (text) =>
      setOpened((now) => (now?.id === doc.id ? { ...now, text } : now));
    try {
      show((await getDocument(doc.id)).text);
    } catch (error) {
      handleError(error, show);
    }
  }

  async function removeDocument(doc) {
    if (!window.confirm(`Delete "${doc.title}"? This can't be undone.`)) return;
    try {
      await deleteDocument(doc.id);
      setPage("ask");
      setOpened(null);
      setDocuments((list) => list.filter((item) => item.id !== doc.id));
    } catch (error) {
      handleError(error, (text) => window.alert(text));
    }
  }

  if (loading) return <p className="loading">Loading your documents…</p>;
  if (!user) return <Login onLogin={loadAccount} notice={notice} />;

  return (
    <div className="app" data-role={user.role}>
      <header className="topbar">
        <strong className="brand">Knowledge Assistant</strong>
        {user.role === "admin" && (
          <nav aria-label="Pages">
            <button aria-current={page === "ask" ? "page" : undefined} onClick={() => setPage("ask")}>
              Assistant
            </button>
            <button aria-current={page === "add" ? "page" : undefined} onClick={() => setPage("add")}>
              Upload document
            </button>
            <button aria-current={page === "people" ? "page" : undefined} onClick={() => setPage("people")}>
              User management
            </button>
          </nav>
        )}
        <AccountMenu user={user} onSettings={() => setPage("account")} onLogout={() => logout()} />
      </header>

      <aside className="shelf">
        <h2>Available documents</h2>
        <p>
          {user.department && <b>{user.department}. </b>}
          Answers are based only on these documents.
        </p>
        {documents.length > 0 ? (
          <ul>
            {documents.map((doc) => (
              <li key={doc.id}>
                <button
                  aria-current={page === "read" && opened?.id === doc.id ? "true" : undefined}
                  onClick={() => openDocument(doc)}
                >
                  {doc.title}
                  {doc.department && <small>{doc.department}</small>}
                </button>
              </li>
            ))}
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
        {page === "read" && opened && (
          <article className="reader">
            <button className="quiet" onClick={() => setPage("ask")}>Back to assistant</button>
            <h1>{opened.title}</h1>
            <p>{opened.text}</p>
            {user.role === "admin" && (
              <button className="danger" onClick={() => removeDocument(opened)}>
                Delete document
              </button>
            )}
          </article>
        )}
        {page === "add" && user.role === "admin" && (
          <Upload
            departments={departments}
            onError={handleError}
            onUploaded={async () => setDocuments(await getDocuments())}
          />
        )}
        {page === "account" && (
          <Account
            user={user}
            onBack={() => setPage("ask")}
            onDeleted={() => logout("Your account has been deleted.")}
            onError={handleError}
          />
        )}
        {page === "people" && user.role === "admin" && (
          <People me={user} departments={departments} onError={handleError} />
        )}
      </main>
    </div>
  );
}
