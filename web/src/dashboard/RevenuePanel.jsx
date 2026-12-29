import React, { useState } from 'react';
import { money, shortMoney } from './format.js';

const paymentColors = ['#47e4c4', '#b9ed79', '#65a9f3', '#be9ff6', '#77aeb5', '#d9a0a9', '#d7c994', '#899dac'];

export function RevenuePanel({ data }) {
  const [measure, setMeasure] = useState('fare');
  const items = [...(data?.payments || [])].sort((left, right) => right[measure] - left[measure]);
  const positives = items.reduce((sum, item) => sum + Math.max(0, item[measure]), 0);
  let offset = 0;
  const colors = items.map((item, index) => {
    const start = offset;
    offset += positives ? Math.max(0, item[measure]) / positives * 100 : 0;
    return { ...item, percentage: offset - start, color: paymentColors[index % paymentColors.length], start, end: offset };
  });
  const stops = colors.filter(item => item.percentage > 0).map(item => `${item.color} ${item.start}% ${item.end}%`);
  const legend = list => list.map(item => <li key={item.name}>
    <i aria-hidden="true" style={{ backgroundColor: item.color }} /><span>{item.name}</span>
    <small aria-label={`${item.percentage.toFixed(1)}% of positive amounts`}>{item.percentage.toFixed(1)}%</small>
    <strong title={money.format(item[measure])}>{shortMoney.format(item[measure])}</strong>
  </li>);

  return <section className="panel revenue" id="revenue" aria-labelledby="revenue-title">
    <header className="panel-heading">
      <div><h2 id="revenue-title">Revenue by payment type</h2><p>{measure === 'fare' ? 'Share of reported fare revenue' : 'Share of reported passenger charges'}</p></div>
      <select aria-label="Revenue measure" value={measure} onChange={event => setMeasure(event.target.value)}>
        <option value="fare">Fare amount</option><option value="revenue">Total charges</option>
      </select>
    </header>
    {colors.length ? <>
      <div className="revenue-content">
        <div className="donut" style={{ background: stops.length ? `conic-gradient(${stops.join(', ')})` : undefined }}>
          <div><strong title={money.format(data[measure])}>{shortMoney.format(data[measure])}</strong><small>Total USD</small></div>
        </div>
        <div className="payment-breakdown">
          <ul className="payment-list" aria-label="Payment types and revenue">{legend(colors.slice(0, 4))}</ul>
          {colors.length > 4 && <details><summary>All payment types</summary><ul className="payment-list extra-payments">{legend(colors.slice(4))}</ul></details>}
        </div>
      </div>
      <p className="revenue-note">{colors.some(item => item[measure] < 0) ? 'The chart shows positive amounts. Totals include adjustments.' : measure === 'fare' ? 'Fare amounts include signed adjustments.' : 'Includes signed adjustments. Cash tips are excluded.'}</p>
    </> : <p className="empty">No payment records to display.</p>}
  </section>;
}
