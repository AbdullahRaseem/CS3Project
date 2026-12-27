import { useState } from "react";
import { reportReasons, sendReport, setMemberBlock } from "../data/social";
import Sheet from "./Sheet";

// target: { kind, path, owner, name }. The path tells whoever reviews the report where to look.
export default function ReportSheet({ uid, target, isFollowing = false, onClose }) {
  const [working, setWorking] = useState(false);
  const [sent, setSent] = useState("");
  const [problem, setProblem] = useState("");

  async function submit(event) {
    event.preventDefault();
    if (working) return;
    const fields = new FormData(event.currentTarget);
    setWorking(true);
    setProblem("");
    try {
      await sendReport(uid, target, fields.get("reason"), fields.get("details"));
    } catch {
      setProblem("Couldn’t send the report. Check your connection and try again.");
      setWorking(false);
      return;
    }
    let result = "Report sent. Thanks for telling us.";
    if (fields.get("block")) {
      try {
        await setMemberBlock(uid, target.owner, false, isFollowing);
        result = `Report sent, and ${target.name} is blocked.`;
      } catch {
        result = `Report sent, but ${target.name} couldn’t be blocked. Try again from their options.`;
      }
    }
    setSent(result);
    setWorking(false);
  }

  if (sent) return <Sheet title="Report" onClose={onClose}>
    <p role="status">{sent}</p>
    <button type="button" onClick={onClose}>Done</button>
  </Sheet>;

  return <Sheet title={"Report " + target.kind} onClose={onClose}>
    <form className="stack" onSubmit={submit}>
      <p>The people who run GymFit will see this report. {target.name} won’t be told.</p>
      <label>What’s wrong?<select name="reason" required defaultValue="">
        <option value="" disabled>Choose a reason</option>
        {reportReasons.map((reason) => <option key={reason}>{reason}</option>)}
      </select></label>
      <label>Details (optional)<textarea name="details" rows={3} maxLength={500} /></label>
      <label className="check"><input type="checkbox" name="block" />Also block {target.name}</label>
      {problem && <p role="alert">{problem}</p>}
      <button type="submit" disabled={working}>{working ? "Sending…" : "Send report"}</button>
    </form>
  </Sheet>;
}
