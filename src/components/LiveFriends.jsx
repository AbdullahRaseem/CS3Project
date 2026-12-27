import { useLiveFriends, useShareLive } from "../data/challenges";
import { useConnections } from "../data/social";
import "./FriendActivity.css";

export function LiveList({ live }) {
  return <ul className="live-list">{live.map(({ id, name, done, total }) => <li key={id}>
    <span className="gym-active-pulse" aria-hidden="true" /><strong>{name}</strong>
    <span>{done} of {total} sets</span></li>)}</ul>;
}

export default function LiveFriends({ uid, done, total }) {
  const { friends } = useConnections({ uid });
  const live = useLiveFriends(friends);
  useShareLive(uid, done, total);
  return <section className="live-friends" aria-label="Training with friends">
    {live.length ? <LiveList live={live} /> : <p>Sharing your progress. No friends are training right now.</p>}
  </section>;
}
