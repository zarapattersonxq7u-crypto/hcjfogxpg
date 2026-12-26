import type { Fixture, MatchState } from '../types';

const STATE_CLASS: Record<MatchState, string> = {
  live: 'live',
  halftime: 'halftime',
  scheduled: 'scheduled',
  finished: 'finished',
  postponed: 'postponed',
  cancelled: 'cancelled',
  unknown: 'unknown',
};

/** Single-line Arabic status used across cards and headers. */
export function statusLine(fixture: Fixture | null | undefined): string {
  if (!fixture) return '';
  const { state, labelAr, periodLabel } = fixture.status;
  if (state === 'live') {
    const minute = fixture.minuteLabel ? ` · ${fixture.minuteLabel}'` : '';
    return `${labelAr}${minute}`;
  }
  if (state === 'halftime') return periodLabel || labelAr;
  return labelAr;
}

export default function StatusBadge({ fixture, size = 'md' }: { fixture: Fixture; size?: 'sm' | 'md' }) {
  const state = fixture.status.state;
  return (
    <span className={`status status--${STATE_CLASS[state]} status--${size}`} data-state={state}>
      {state === 'live' && <span className="status__dot" aria-hidden="true" />}
      <span className="status__text">{statusLine(fixture)}</span>
    </span>
  );
}
