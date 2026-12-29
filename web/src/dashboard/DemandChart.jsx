import React, { useState } from 'react';
import { Icon } from '../components/Icon.jsx';
import { count, compact, hourLabel } from './format.js';

const hours = Array.from({ length: 24 }, (_, i) => i);
const blankHours = hours.map(() => 0);

function axisStep(maximum) {
  if (maximum <= 4) return 1;
  const step = maximum / 4;
  const magnitude = 10 ** Math.floor(Math.log10(step));
  return [1, 2, 2.5, 5, 10].find(base => base * magnitude >= step) * magnitude;
}

export function DemandChart({ data, selected, onSelectZone, chartRef, selectRef }) {
  const [activeHour, setActiveHour] = useState(null);
  const zones = data?.zones || [];
  const selection = zones.find(zone => String(zone.zone_id) === selected);
  const series = selection?.hours || data?.hours || blankHours;
  const max = Math.max(...series);
  const peak = max > 0 ? series.indexOf(max) : null;
  const step = axisStep(max);
  const intervals = max ? Math.ceil(max / step) : 4;
  const ceiling = step * intervals;
  const ranked = [...zones].sort((left, right) => left.name.localeCompare(right.name));
  const names = new Map();
  for (const { name } of ranked) names.set(name, (names.get(name) || 0) + 1);
  const hour = activeHour ?? peak;

  return <section ref={chartRef} className="panel demand" id="demand" aria-labelledby="demand-title">
    <header className="panel-heading">
      <div><h2 id="demand-title">Hourly pickup demand</h2><p>Pickup volume by hour of day</p></div>
      <select ref={selectRef} aria-label="Pickup zone" value={selection ? selected : ''} disabled={!zones.length}
        onChange={event => onSelectZone(event.target.value)}>
        <option value="">All zones</option>
        {ranked.map(zone => <option key={String(zone.zone_id)} value={String(zone.zone_id)}>
          {names.get(zone.name) > 1 ? `${zone.name} · Zone ${zone.zone_id}` : zone.name}
        </option>)}
      </select>
    </header>
    <div className="plot-info" aria-live="off">
      <div>{hour != null ? <><strong>{count.format(series[hour])}</strong><span> pickups</span></> : <strong>—</strong>}</div>
      {hour != null && <span className="hour-readout"><Icon name="clock" />{hourLabel(hour)}</span>}
    </div>
    <div className="chart" style={{ '--grid-interval': `${100 / intervals}%` }}>
      <div className="y-axis" aria-hidden="true">
        {Array.from({ length: intervals + 1 }, (_, index) =>
          <span key={index} style={{ '--tick': `${index / intervals * 100}%` }}>{compact.format(ceiling - step * index)}</span>
        )}
      </div>
      <div className="bars" role="group" aria-label={`Hourly pickups for ${selection?.name || 'all zones'}`}>
        {hours.map(index => <button className={`bar-slot ${index === peak ? 'is-peak' : ''}`} type="button" key={index}
          aria-label={`${hourLabel(index)}, ${count.format(series[index])} pickups${index === peak ? ', peak hour' : ''}`}
          disabled={!data?.trips}
          onMouseEnter={() => setActiveHour(index)} onMouseLeave={() => setActiveHour(null)}
          onFocus={() => setActiveHour(index)} onBlur={() => setActiveHour(null)} onClick={() => setActiveHour(index)}>
          <span className="bar" style={{ '--fill': `${series[index] / ceiling * 100}%` }} />
        </button>)}
      </div>
      <div className="x-axis" aria-hidden="true">{[0, 4, 8, 12, 16, 20, 23].map(index =>
        <span key={index} style={{ '--hour': (index + 0.5) / 24 * 100 + '%' }}>{hourLabel(index)}</span>
      )}</div>
    </div>
    <div className="chart-footer"><span><i className="chart-key" /> Pickups</span><span><i className="chart-key peak" /> Peak hour</span><span className="chart-time">Hour of day · NYC</span></div>
  </section>;
}
