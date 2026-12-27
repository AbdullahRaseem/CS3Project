import { useEffect, useRef, useState } from "react";
import ArrowUpwardRounded from "@mui/icons-material/ArrowUpwardRounded";
import { askCoach, coachProblem, startCoachChat } from "../data/aiCoach";
import { coachContext } from "../data/coachContext";
import Sheet from "./Sheet";

const starters = ["What should I train today?", "How do I break a plateau?", "Is my training balanced?"];
const consentKey = (uid) => "gymfit-ai-coach-ok-" + uid;

function hasAgreed(uid) {
  try { return localStorage.getItem(consentKey(uid)) === "yes"; } catch { return false; }
}

export default function CoachChat({ uid, data, gym, onClose }) {
  const [agreed, setAgreed] = useState(() => hasAgreed(uid));
  const context = coachContext({ data, gym });

  function agree(event) {
    event.preventDefault();
    try { localStorage.setItem(consentKey(uid), "yes"); } catch { /* Ask again next time. */ }
    setAgreed(true);
  }

  if (agreed) return <Conversation context={context} onClose={onClose} />;
  return <Sheet title="Before you chat" onClose={onClose}>
    <form className="stack" onSubmit={agree}>
      <p>The AI coach is Google Gemini. Your questions and a summary of your training are sent to Google to get an answer.</p>
      <p>This app uses Gemini’s free version. Google may use what is sent to improve its products, and people may review it. Don’t share health conditions, names, or anything private.</p>
      <details><summary>See the summary that is sent</summary><pre className="coach-context">{context}</pre></details>
      <p>AI can be wrong. It isn’t medical advice.</p>
      <label className="check"><input type="checkbox" required />I’m 18 or older, and I’m not in the EEA, Switzerland, or the UK.</label>
      <button>Agree and start</button>
    </form>
  </Sheet>;
}

function Conversation({ context, onClose }) {
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [waiting, setWaiting] = useState(false);
  const [problem, setProblem] = useState("");
  const chat = useRef(null);
  const end = useRef(null);
  const open = useRef(true);

  useEffect(() => {
    open.current = true;
    return () => { open.current = false; };
  }, []);
  useEffect(() => { if (messages.length) end.current?.scrollIntoView({ block: "end" }); }, [messages, problem]);

  async function ask(question) {
    const text = question.trim();
    if (!text || waiting) return;
    setDraft("");
    setProblem("");
    setWaiting(true);
    const before = messages;
    const asked = [...before, { from: "me", text }];
    setMessages(asked);
    try {
      chat.current ??= startCoachChat(context);
      await askCoach(chat.current, text, (reply) => { if (open.current) setMessages([...asked, { from: "coach", text: reply }]); });
    } catch (error) {
      if (!open.current) return;
      // The model doesn't remember a failed question, so put it back in the box.
      setMessages(before);
      setDraft(text);
      setProblem(coachProblem(error));
    }
    if (open.current) setWaiting(false);
  }

  const thinking = waiting && messages.at(-1)?.from === "me";
  return <Sheet title="AI coach" onClose={onClose} className="coach-chat" footer={
    <form className="coach-compose" onSubmit={(event) => { event.preventDefault(); ask(draft); }}>
      <textarea rows={1} aria-label="Question for the AI coach" placeholder="Ask about your training" maxLength={500} required
        value={draft} onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); ask(draft); } }} />
      <button className="icon-button" aria-label="Send" disabled={waiting || !draft.trim()}><ArrowUpwardRounded aria-hidden="true" /></button>
    </form>}>
    {!messages.length && <div className="stack">
      <p>Ask about your workouts, exercises, or recovery.</p>
      <div className="coach-starters">{starters.map((text) => <button key={text} type="button" className="secondary" disabled={waiting} onClick={() => ask(text)}>{text}</button>)}</div>
    </div>}
    {messages.length > 0 && <ol className="coach-messages" aria-label="Conversation" aria-live="polite" aria-busy={waiting}>
      {messages.map((message, index) => <li key={index} className={message.from === "me" ? "is-mine" : undefined}>{message.text}</li>)}
    </ol>}
    {thinking && <p role="status">Thinking…</p>}
    {problem && <p role="alert">{problem}</p>}
    <p className="muted">Answers come from Google Gemini and can be wrong. Not medical advice. This chat isn’t saved in GymFit.</p>
    <span ref={end} />
  </Sheet>;
}
