import React from 'react';
import { Icon } from '../components/Icon.jsx';
import { count, compact, hourLabel, money, shortMoney } from './format.js';

export function SummaryMetrics({ data }) {
  const peak = data?.trips ? data.hours.indexOf(Math.max(...data.hours)) : null;
  const duration = data?.avg_seconds == null ? null : Math.round(data.avg_seconds);
  const values = [
    ['taxi', 'mint', 'Total trips', data ? count.format(data.trips) : null,
      data?.trips ? `${compact.format(data.taxi_totals.yellow)} yellow · ${compact.format(data.taxi_totals.green)} green` : 'Valid completed trips'],
    ['wallet', 'gold', 'Fare revenue', data ? shortMoney.format(data.fare) : null, 'Reported fare amount · USD', data && money.format(data.fare)],
    ['clock', 'blue', 'Average trip duration', duration == null ? null : <>{Math.floor(duration / 60)}<small>m</small> {duration % 60}<small>s</small></>, 'Pickup to drop-off'],
    ['activity', 'lavender', 'Peak pickup hour', peak == null ? null : hourLabel(peak),
      peak == null ? 'New York time' : `${count.format(data.hours[peak])} pickups in this hour`],
  ];
  return <section className="metrics" aria-label="Summary metrics">
    {values.map(([icon, color, label, value, detail, title]) => <article key={label} className="metric">
      <div className="metric-label"><h2>{label}</h2><span className={`metric-icon ${color}`}><Icon name={icon} /></span></div>
      <div className="metric-value" title={title || undefined}>{value ?? '—'}</div>
      <p>{detail}</p>
    </article>)}
  </section>;
}
