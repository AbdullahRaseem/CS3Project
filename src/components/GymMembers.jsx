import { useEffect, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "../firebase";
import { ensurePublicGym } from "../data/gymSharing";
import { setGymMembership, toggleFollow, useGymMembers, useMemberProfile } from "../data/social";

export default function GymMembers({ gym, user, connections, openPeople }) {
  const { profile } = useMemberProfile(user.uid);
  const [membership, setMembership] = useState(undefined);
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState("");
  const [joining, setJoining] = useState(false);
  const members = useGymMembers(gym.id, Boolean(membership));

  useEffect(() => onSnapshot(doc(db, "gymMembers", gym.id, "members", user.uid), { includeMetadataChanges: true },
    (snapshot) => {
      if (!snapshot.metadata.hasPendingWrites) setMembership(snapshot.exists() ? snapshot.data() : null);
    },
    () => setStatus("Gym membership is currently unavailable.")), [gym.id, user.uid]);

  async function saveMembership(event) {
    event.preventDefault();
    if (pending) return;
    const isLeaving = Boolean(membership);
    const alias = isLeaving ? "" : new FormData(event.currentTarget).get("gymNickname").trim();
    if (!isLeaving && !alias) return;
    setPending(true);
    setStatus("");
    try {
      if (!isLeaving) await ensurePublicGym(user, gym);
      await setGymMembership(gym.id, user.uid, alias, isLeaving);
      setJoining(false);
      setStatus(isLeaving ? "You left this gym’s member list." : "You joined this gym’s member list.");
    } catch {
      setStatus("Couldn’t update your gym membership. Try again.");
    } finally {
      setPending(false);
    }
  }

  async function follow(member, currentlyFollowing) {
    try {
      await toggleFollow(user.uid, member.id, currentlyFollowing);
      setStatus(currentlyFollowing ? "Unfollowed." : "Following " + member.name + ".");
    } catch {
      setStatus("Couldn’t update this connection.");
    }
  }

  const followingIds = new Set(connections.following.map((member) => member.id));
  const followerIds = new Set(connections.followers.map((member) => member.id));
  const blockedIds = new Set(connections.blocked.map((member) => member.id));
  const otherMembers = members.rows.filter((member) => member.id !== user.uid && !blockedIds.has(member.id));

  return <section className="panel gym-members">
    <h2>Gym members</h2>
    <p>Joining shows your nickname to other members who opted in at this public gym. Your attendance and workout schedule stay private.</p>
    {membership === undefined && !status && <p>Loading membership…</p>}
    {membership === null && !joining && <button type="button" onClick={() => setJoining(true)}>Join member list</button>}
    {membership === null && joining && <form className="stack" onSubmit={saveMembership}>
      <label>Gym nickname<input name="gymNickname" defaultValue={profile?.name ?? ""} maxLength={40} required /></label>
      <div className="actions">
        <button disabled={pending}>Show my nickname at this gym</button>
        <button type="button" className="secondary" disabled={pending} onClick={() => setJoining(false)}>Cancel</button>
      </div>
    </form>}
    {membership && <>
      <form className="actions" onSubmit={saveMembership}><span>Listed as <strong>{membership.name}</strong></span>
        <button className="secondary" disabled={pending}>Leave member list</button>
      </form>
      {members.error && <p>{members.error}</p>}
      {members.loading && <p>Loading members…</p>}
      {!members.loading && !members.error && !otherMembers.length && <p>No other members are listed here yet.</p>}
      <ul className="gym-member-list">
        {otherMembers.map((member) => <li className="planner-row" key={member.id}>
          <strong>{member.name}</strong>
          <div className="actions">
            <button type="button" className="secondary" onClick={() => follow(member, followingIds.has(member.id))}
              aria-label={(followingIds.has(member.id) ? "Unfollow " : "Follow ") + member.name}>
              {followingIds.has(member.id) ? "Unfollow" : followerIds.has(member.id) ? "Follow back" : "Follow"}
            </button>
            {followingIds.has(member.id) && followerIds.has(member.id) && <button type="button" onClick={() => openPeople(member)}
              aria-label={"Message " + member.name}>Message</button>}
          </div>
        </li>)}
      </ul>
    </>}
    {status && <p role="status">{status}</p>}
  </section>;
}
