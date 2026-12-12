import { Link } from 'react-router-dom';

/*
 * Clickable tool card. `to` makes the whole card a router link,
 * `action` (optional) renders a button for tools that act in place.
 */
export default function ToolCard({
  to,
  action,
  icon = '🛠️',
  color = '',
  title,
  description,
  tag
}) {
  const inner = (
    <>
      <div className={`card-icon ${color}`}>{icon}</div>
      <h3>{title}</h3>
      <p>{description}</p>
      {tag && <span className="tool-tag">{tag}</span>}
    </>
  );

  if (to) {
    return (
      <Link to={to} className="tool-card">
        {inner}
      </Link>
    );
  }

  return (
    <div className="tool-card" role="button" tabIndex={0} onClick={action} onKeyDown={(e) => e.key === 'Enter' && action?.()}>
      {inner}
    </div>
  );
}
