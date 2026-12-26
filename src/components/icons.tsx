import type { SVGProps } from 'react';

type Props = SVGProps<SVGSVGElement>;

const stroke = {
  viewBox: '0 0 24 24',
  width: 22,
  height: 22,
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
};

export function IconHome(props: Props) {
  return (
    <svg {...stroke} {...props}>
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5" />
    </svg>
  );
}

export function IconCalendar(props: Props) {
  return (
    <svg {...stroke} {...props}>
      <rect x="3" y="5" width="18" height="16" rx="3" />
      <path d="M3 10h18M8 3v4M16 3v4" />
      <path d="M8 14h2M14 14h2M8 17.5h2" />
    </svg>
  );
}

export function IconLive(props: Props) {
  return (
    <svg {...stroke} {...props}>
      <circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none" />
      <path d="M7.8 7.8a6 6 0 0 0 0 8.4M16.2 7.8a6 6 0 0 1 0 8.4" />
      <path d="M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14" opacity=".55" />
    </svg>
  );
}

export function IconTrophy(props: Props) {
  return (
    <svg {...stroke} {...props}>
      <path d="M7 4h10v5a5 5 0 0 1-10 0V4Z" />
      <path d="M7 5H4v2a3 3 0 0 0 3 3M17 5h3v2a3 3 0 0 1-3 3" />
      <path d="M12 14v4M8.5 21h7l-1-3h-5l-1 3Z" />
    </svg>
  );
}

export function IconStar(props: Props) {
  return (
    <svg {...stroke} {...props}>
      <path d="m12 3.5 2.7 5.6 6.1.8-4.5 4.3 1.1 6-5.4-3-5.4 3 1.1-6L3.2 9.9l6.1-.8L12 3.5Z" />
    </svg>
  );
}

export function IconSearch(props: Props) {
  return (
    <svg {...stroke} {...props}>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}

export function IconChevron(props: Props) {
  return (
    <svg {...stroke} {...props}>
      <path d="m14.5 5.5-6 6.5 6 6.5" />
    </svg>
  );
}

export function IconClock(props: Props) {
  return (
    <svg {...stroke} {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7.5V12l3 2" />
    </svg>
  );
}

export function IconRefresh(props: Props) {
  return (
    <svg {...stroke} {...props}>
      <path d="M20 11a8 8 0 0 0-14.3-4.3L4 8.5" />
      <path d="M4 4v4.5h4.5" />
      <path d="M4 13a8 8 0 0 0 14.3 4.3L20 15.5" />
      <path d="M20 20v-4.5h-4.5" />
    </svg>
  );
}

export function IconPin(props: Props) {
  return (
    <svg {...stroke} {...props}>
      <path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11Z" />
      <circle cx="12" cy="10" r="2.6" />
    </svg>
  );
}

export function IconBall(props: Props) {
  return (
    <svg {...stroke} {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="m12 7.5 3.4 2.5-1.3 4h-4.2L8.6 10 12 7.5Z" />
      <path d="M12 3v4.5M4.2 9.6l4.4.4M19.8 9.6l-4.4.4M7 19.2l2.9-3.2M17 19.2l-2.9-3.2" />
    </svg>
  );
}

export function IconCard(props: Props) {
  return (
    <svg {...stroke} {...props}>
      <rect x="7" y="3.5" width="10" height="17" rx="2" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function IconSub(props: Props) {
  return (
    <svg {...stroke} {...props}>
      <path d="M7 7l5 5-5 5M17 7l-5 5 5 5" opacity=".9" />
    </svg>
  );
}

export function IconWhistle(props: Props) {
  return (
    <svg {...stroke} {...props}>
      <path d="M4 9h10l5-3v9l-5-3H4a2 2 0 0 1 0-4Z" />
      <path d="M9 13v3M13 13v3" />
    </svg>
  );
}
