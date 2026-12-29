import React from 'react';
import { Icon } from '../components/Icon.jsx';
import { count } from './format.js';

export function TopZones({ data, selected, onSelectZone }) {
  const zones = data?.zones.slice(0, 5) || [];
  return <section className="panel zones" aria-labelledby="zones-title">
    <header className="panel-heading">
      <div><h2 id="zones-title">Top pickup zones</h2><p>Ranked by pickup volume</p></div>
      <Icon name="pin" className="panel-icon" />
    </header>
    {zones.length ? <ol className="zone-list">{zones.map((zone, index) => {
      const id = String(zone.zone_id);
      return <li key={id}><button type="button" aria-pressed={id === selected} onClick={() => onSelectZone(id)}>
        <span className="zone-rank">{String(index + 1).padStart(2, '0')}</span>
        <span className="zone-label"><span className="zone-name">{zone.name}</span></span>
        <span className="zone-meter" aria-hidden="true"><i style={{ width: `${zone.trips / zones[0].trips * 100}%` }} /></span>
        <strong>{count.format(zone.trips)}</strong>
      </button></li>;
    })}</ol> : <p className="empty">No pickup zones to display.</p>}
  </section>;
}
