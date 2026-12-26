import { addDays, formatDateLong, isValidDateKey, relativeDayLabel } from '../lib/time';

interface Props {
  date: string;
  todayKey: string;
  onChange: (date: string) => void;
  min?: string;
  max?: string;
}

export default function DateStrip({ date, todayKey, onChange, min = '2000-01-01', max = '2035-12-31' }: Props) {
  const quick = [
    { label: 'أمس', value: addDays(todayKey, -1) },
    { label: 'اليوم', value: todayKey },
    { label: 'غداً', value: addDays(todayKey, 1) },
  ];

  return (
    <div className="date-strip" aria-label="اختيار تاريخ المباريات">
      <div className="date-strip__nav">
        <button
          type="button"
          className="icon-btn icon-btn--square"
          aria-label="اليوم السابق"
          onClick={() => onChange(addDays(date, -1))}
        >
          <span aria-hidden="true" className="chev chev--prev">
            ›
          </span>
        </button>

        <label className="date-strip__picker">
          <span className="date-strip__rel">{relativeDayLabel(date, todayKey)}</span>
          <span className="date-strip__date">{formatDateLong(date)}</span>
          <input
            type="date"
            className="date-strip__input"
            value={date}
            min={min}
            max={max}
            aria-label="اختر تاريخاً من التقويم"
            onChange={(event) => {
              const value = event.target.value;
              if (isValidDateKey(value)) onChange(value);
            }}
          />
        </label>

        <button
          type="button"
          className="icon-btn icon-btn--square"
          aria-label="اليوم التالي"
          onClick={() => onChange(addDays(date, 1))}
        >
          <span aria-hidden="true" className="chev chev--next">
            ‹
          </span>
        </button>
      </div>

      <div className="chips">
        {quick.map((item) => (
          <button
            key={item.value}
            type="button"
            className={`chip${date === item.value ? ' chip--active' : ''}`}
            aria-pressed={date === item.value}
            onClick={() => onChange(item.value)}
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}
