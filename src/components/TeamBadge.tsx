import { useEffect, useState } from 'react';

interface Props {
  name: string;
  badge: string | null;
  size?: 'sm' | 'md' | 'lg';
}

function initialsOf(name: string): string {
  const words = name
    .replace(/[^\p{L}\p{N} ]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return '؟';
  if (words.length === 1) return words[0].slice(0, 2);
  return `${words[0][0]}${words[1][0]}`;
}

export default function TeamBadge({ name, badge, size = 'md' }: Props) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [badge]);

  if (badge && !failed) {
    return (
      <span className={`team-badge team-badge--${size}`}>
        <img
          src={badge}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      </span>
    );
  }

  return (
    <span className={`team-badge team-badge--${size} team-badge--fallback`} aria-hidden="true">
      {initialsOf(name)}
    </span>
  );
}
