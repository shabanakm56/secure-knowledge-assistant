import { useEffect, useRef, useState } from "react";
import { askQuestion } from "./api.js";

export default function Chat({ documents, onError }) {
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const end = useRef(null);

  useEffect(() => {
    if (messages.length) end.current?.scrollIntoView({ block: "end" });
  }, [messages, busy, error]);

  async function send(value) {
    const text = value.trim();
    if (text.length < 3 || busy) return;
    setBusy(true);
    setError("");
    setQuestion("");
    setMessages((list) => [...list, { from: "you", text }]);
    try {
      const reply = await askQuestion(text);
      setMessages((list) => [
        ...list,
        { from: "assistant", text: reply.answer, sources: reply.sources },
      ]);
    } catch (problem) {
      // Put the question back so it can be sent again.
      setMessages((list) => list.slice(0, -1));
      setQuestion(text);
      onError(problem, setError);
    }
    setBusy(false);
  }

  return (
    <section className="chat">
      <div className="messages" aria-live="polite">
        {messages.length === 0 && !busy && (
          <div className="welcome">
            <h1>What do you need to know?</h1>
            <p>Ask in your own words. Each answer shows the document it came from.</p>
            <div className="starters">
              {documents.slice(0, 4).map((doc) => (
                <button key={doc.id} onClick={() => send(`What does ${doc.title} say?`)}>
                  What does {doc.title} say?
                </button>
              ))}
            </div>
          </div>
        )}
        {messages.map((message, index) => (
          <article key={index} className={message.from}>
            <p>{message.text}</p>
            {message.sources?.length > 0 && (
              <footer>
                From{" "}
                {message.sources.map((title) => (
                  <span className="source" key={title}>{title}</span>
                ))}
              </footer>
            )}
          </article>
        ))}
        {busy && <p className="thinking">Reading your documents…</p>}
        <div ref={end} />
      </div>

      {error && <p className="error" role="alert">{error}</p>}
      <form className="ask" onSubmit={(event) => { event.preventDefault(); send(question); }}>
        <input aria-label="Your question" placeholder="What is the late fee for library books?"
          maxLength={500} value={question}
          onChange={(event) => setQuestion(event.target.value)} />
        <button className="primary" disabled={busy || question.trim().length < 3}>Ask</button>
      </form>
    </section>
  );
}
