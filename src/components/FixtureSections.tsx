import { useMemo } from 'react';
import type { Fixture } from '../types';
import { addDays } from '../lib/time';
import { groupFixtures } from '../lib/fixtures';
import MatchList from './MatchList';
import { SectionHeader } from './States';

export default function FixtureSections({
  fixtures,
  todayKey,
  showLeague = true,
  emptyTitle = 'لا توجد مباريات',
  emptyHint,
}: {
  fixtures: Fixture[];
  todayKey: string;
  showLeague?: boolean;
  emptyTitle?: string;
  emptyHint?: string;
}) {
  const tomorrowKey = addDays(todayKey, 1);
  const buckets = useMemo(() => groupFixtures(fixtures, todayKey, tomorrowKey), [fixtures, todayKey, tomorrowKey]);
  const total =
    buckets.live.length +
    buckets.today.length +
    buckets.tomorrow.length +
    buckets.upcoming.length +
    buckets.finished.length +
    buckets.postponed.length;

  if (total === 0) {
    return (
      <div className="state state--empty">
        <span className="state__icon" aria-hidden="true">
          ⚽
        </span>
        <h3 className="state__title">{emptyTitle}</h3>
        {emptyHint && <p className="state__text">{emptyHint}</p>}
      </div>
    );
  }

  const sections: Array<{ key: keyof typeof buckets; title: string; live?: boolean }> = [
    { key: 'live', title: '🔴 مباشر الآن LIVE', live: true },
    { key: 'today', title: 'مباريات اليوم' },
    { key: 'tomorrow', title: 'مباريات الغد' },
    { key: 'upcoming', title: 'المباريات القادمة' },
    { key: 'finished', title: 'المباريات المنتهية' },
    { key: 'postponed', title: 'المباريات المؤجلة أو الملغاة' },
  ];

  return (
    <div className="fixture-sections">
      {sections.map((section) => {
        const list = buckets[section.key];
        if (!list.length) return null;
        return (
          <section key={section.key} className="fixture-section" aria-label={section.title}>
            <SectionHeader title={section.title} count={list.length} live={section.live} />
            <MatchList fixtures={list} todayKey={todayKey} showLeague={showLeague} />
          </section>
        );
      })}
    </div>
  );
}
