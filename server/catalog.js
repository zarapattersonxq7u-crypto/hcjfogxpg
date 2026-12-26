/**
 * The user-facing league catalog. Provider ids come from TheSportsDB
 * (verified against its own league list); names are resolved from the
 * provider response, so nothing is shown as available unless the provider
 * actually returned it.
 */
export const LEAGUE_CATALOG = [
  {
    key: 'premier-league',
    nameAr: 'الدوري الإنجليزي الممتاز',
    countryAr: 'إنجلترا',
    providerId: '4328',
    match: /^english premier league$/i,
  },
  {
    key: 'la-liga',
    nameAr: 'الدوري الإسباني',
    countryAr: 'إسبانيا',
    providerId: '4335',
    match: /^spanish la liga$/i,
  },
  {
    key: 'serie-a',
    nameAr: 'الدوري الإيطالي',
    countryAr: 'إيطاليا',
    providerId: '4332',
    match: /^italian serie a$/i,
  },
  {
    key: 'bundesliga',
    nameAr: 'الدوري الألماني',
    countryAr: 'ألمانيا',
    providerId: '4331',
    match: /^german bundesliga$/i,
  },
  {
    key: 'ligue-1',
    nameAr: 'الدوري الفرنسي',
    countryAr: 'فرنسا',
    providerId: '4334',
    match: /^french ligue 1$/i,
  },
  {
    key: 'iraqi-league',
    nameAr: 'الدوري العراقي',
    countryAr: 'العراق',
    providerId: '5056',
    match: /(iraqi premier league|iraq stars league|iraq premier league)/i,
  },
  {
    key: 'champions-league',
    nameAr: 'دوري أبطال أوروبا',
    countryAr: 'أوروبا',
    providerId: null,
    match: /^(?!.*(women|youth|u19|u21|u23|asia|afc|concacaf|qualif)).*champions league/i,
  },
  {
    key: 'europa-league',
    nameAr: 'الدوري الأوروبي',
    countryAr: 'أوروبا',
    providerId: null,
    match: /^(?!.*(conference|women|youth|u19|u21|qualif)).*europa league/i,
  },
  {
    key: 'international',
    nameAr: 'البطولات الدولية',
    countryAr: 'العالم',
    providerId: null,
    kind: 'international',
    match: /^(?!.*(women|youth|u17|u19|u20|u21|u23|qualif|club|olympic)).*(world cup|european championship|uefa euro|copa america|nations league|confederations|afcon|asian cup|friendl)/i,
  },
];

export function resolveCatalog(candidates) {
  const list = Array.isArray(candidates) ? candidates.filter((item) => item && item.id) : [];
  return LEAGUE_CATALOG.map((entry) => {
    const byId = entry.providerId ? list.find((item) => String(item.id) === String(entry.providerId)) : null;
    const found = byId || list.find((item) => entry.match.test(String(item.name || '')));
    return {
      key: entry.key,
      nameAr: entry.nameAr,
      countryAr: entry.countryAr,
      kind: entry.kind || 'league',
      providerId: found ? String(found.id) : entry.providerId || null,
      nameEn: found?.name || null,
      badge: found?.badge || null,
      season: found?.season || null,
      available: Boolean(found),
    };
  });
}
