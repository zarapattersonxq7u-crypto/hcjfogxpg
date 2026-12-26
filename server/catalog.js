/**
 * The user-facing league catalog. Names, ids, badges and current seasons are
 * resolved from TheSportsDB responses: an entry is only marked as available
 * when the provider actually returned it. Nothing is invented when the
 * provider does not cover a competition (e.g. on the free key).
 */

const DENY = /(women|feminine|femenin|youth|u1\d|u2\d|reserve|olympic|qualif|friendl|beach|futsal|esport|e-?soccer|virtual)/i;

export const LEAGUE_GROUPS = [
  { key: 'top', labelAr: 'الدوريات الأوروبية الكبرى' },
  { key: 'europe', labelAr: 'البطولات الأوروبية' },
  { key: 'national', labelAr: 'البطولات الدولية' },
  { key: 'arab', labelAr: 'الدوريات العربية' },
  { key: 'cups', labelAr: 'بطولات الكؤوس المحلية' },
];

export const LEAGUE_CATALOG = [
  {
    key: 'premier-league',
    nameAr: 'الدوري الإنجليزي الممتاز',
    countryAr: 'إنجلترا',
    group: 'top',
    providerId: '4328',
    match: /^english premier league$/i,
  },
  {
    key: 'la-liga',
    nameAr: 'الدوري الإسباني',
    countryAr: 'إسبانيا',
    group: 'top',
    providerId: '4335',
    match: /^spanish la liga$/i,
  },
  {
    key: 'serie-a',
    nameAr: 'الدوري الإيطالي',
    countryAr: 'إيطاليا',
    group: 'top',
    providerId: '4332',
    match: /^italian serie a$/i,
  },
  {
    key: 'bundesliga',
    nameAr: 'الدوري الألماني',
    countryAr: 'ألمانيا',
    group: 'top',
    providerId: '4331',
    match: /^german bundesliga$/i,
  },
  {
    key: 'ligue-1',
    nameAr: 'الدوري الفرنسي',
    countryAr: 'فرنسا',
    group: 'top',
    providerId: '4334',
    match: /^french ligue 1$/i,
  },
  {
    key: 'champions-league',
    nameAr: 'دوري أبطال أوروبا',
    countryAr: 'أوروبا',
    group: 'europe',
    providerId: '4480',
    match: /^(uefa )?champions league$/i,
  },
  {
    key: 'europa-league',
    nameAr: 'الدوري الأوروبي',
    countryAr: 'أوروبا',
    group: 'europe',
    providerId: '4481',
    match: /^(uefa )?europa league$/i,
  },
  {
    key: 'conference-league',
    nameAr: 'دوري المؤتمر الأوروبي',
    countryAr: 'أوروبا',
    group: 'europe',
    providerId: '4482',
    match: /^(uefa )?(europa )?conference league$/i,
  },
  {
    key: 'saudi-pro-league',
    nameAr: 'الدوري السعودي للمحترفين',
    countryAr: 'السعودية',
    group: 'arab',
    providerId: null,
    match: /^saudi (pro|professional|premier) league$/i,
  },
  {
    key: 'iraqi-league',
    nameAr: 'الدوري العراقي الممتاز',
    countryAr: 'العراق',
    group: 'arab',
    providerId: '5056',
    match: /^(iraqi premier league|iraq stars league|iraq premier league)$/i,
  },
  {
    key: 'world-cup',
    nameAr: 'كأس العالم',
    countryAr: 'عالمي',
    group: 'national',
    providerId: null,
    kind: 'international',
    match: /^fifa world cup$/i,
  },
  {
    key: 'asian-cup',
    nameAr: 'كأس آسيا',
    countryAr: 'آسيا',
    group: 'national',
    providerId: null,
    kind: 'international',
    match: /^afc asian cup$/i,
  },
  {
    key: 'euro',
    nameAr: 'كأس أمم أوروبا',
    countryAr: 'أوروبا',
    group: 'national',
    providerId: null,
    kind: 'international',
    match: /^(uefa euro( \d{4})?|uefa european championship|european championship)$/i,
  },
  {
    key: 'copa-america',
    nameAr: 'كوبا أمريكا',
    countryAr: 'أمريكا الجنوبية',
    group: 'national',
    providerId: null,
    kind: 'international',
    match: /^((conmebol )?copa am[eé]rica)$/i,
  },
  {
    key: 'afcon',
    nameAr: 'كأس أمم أفريقيا',
    countryAr: 'أفريقيا',
    group: 'national',
    providerId: null,
    kind: 'international',
    match: /^(africa cup of nations|african cup of nations|afcon)$/i,
  },
  // Domestic cups offered by the provider.
  {
    key: 'english-fa-cup',
    nameAr: 'كأس الاتحاد الإنجليزي',
    countryAr: 'إنجلترا',
    group: 'cups',
    kind: 'cup',
    providerId: null,
    match: /^english fa cup$/i,
  },
  {
    key: 'english-league-cup',
    nameAr: 'كأس الرابطة الإنجليزية',
    countryAr: 'إنجلترا',
    group: 'cups',
    kind: 'cup',
    providerId: null,
    match: /^english (league cup|carabao cup)$/i,
  },
  {
    key: 'copa-del-rey',
    nameAr: 'كأس ملك إسبانيا',
    countryAr: 'إسبانيا',
    group: 'cups',
    kind: 'cup',
    providerId: null,
    match: /^spanish copa del rey$/i,
  },
  {
    key: 'coppa-italia',
    nameAr: 'كأس إيطاليا',
    countryAr: 'إيطاليا',
    group: 'cups',
    kind: 'cup',
    providerId: null,
    match: /^italian coppa italia$/i,
  },
  {
    key: 'dfb-pokal',
    nameAr: 'كأس ألمانيا',
    countryAr: 'ألمانيا',
    group: 'cups',
    kind: 'cup',
    providerId: null,
    match: /^german dfb[- ]?pokal$/i,
  },
  {
    key: 'coupe-de-france',
    nameAr: 'كأس فرنسا',
    countryAr: 'فرنسا',
    group: 'cups',
    kind: 'cup',
    providerId: null,
    match: /^french coupe de france$/i,
  },
  {
    key: 'saudi-king-cup',
    nameAr: 'كأس خادم الحرمين الشريفين',
    countryAr: 'السعودية',
    group: 'cups',
    kind: 'cup',
    providerId: null,
    match: /^saudi (king|kings|king's) cup$/i,
  },
  {
    key: 'iraq-fa-cup',
    nameAr: 'كأس العراق',
    countryAr: 'العراق',
    group: 'cups',
    kind: 'cup',
    providerId: null,
    match: /^iraqi fa cup$/i,
  },
  // Legacy aggregate entry kept hidden so older saved favorites still resolve.
  {
    key: 'international',
    nameAr: 'البطولات الدولية',
    countryAr: 'العالم',
    group: 'national',
    providerId: null,
    kind: 'international',
    hidden: true,
    match: /^(?!.*(women|youth|u17|u19|u20|u21|u23|qualif|club|olympic)).*(world cup|european championship|uefa euro|copa america|nations league|confederations|afcon|asian cup|friendl)/i,
  },
];

export function resolveCatalog(candidates) {
  const list = Array.isArray(candidates) ? candidates.filter((item) => item && item.id) : [];
  return LEAGUE_CATALOG.map((entry) => {
    const byId = entry.providerId ? list.find((item) => String(item.id) === String(entry.providerId)) : null;
    const byName = byId || list.find((item) => entry.match.test(String(item.name || '').trim()));
    const found = byName && !DENY.test(String(byName.name || '')) ? byName : null;
    return {
      key: entry.key,
      nameAr: entry.nameAr,
      nameEn: found?.name || null,
      countryAr: entry.countryAr,
      group: entry.group,
      kind: entry.kind || 'league',
      providerId: found ? String(found.id) : entry.providerId || null,
      badge: found?.badge || null,
      season: found?.season || null,
      available: Boolean(found),
      hidden: Boolean(entry.hidden),
    };
  });
}
