import React, { useState } from 'react';
import { Icon } from '../components/Icon.jsx';
import { BoroughFlows } from './BoroughFlows.jsx';
import { count } from './format.js';
import { TripMap } from './TripMap.jsx';

const descriptions = {
  map: 'Top cross-borough taxi zone connections',
  boroughs: 'Trip volume between boroughs',
  routes: 'Most traveled pickup-to-drop-off zone pairs',
};

function TopRoutes({ routes }) {
  if (!routes.length) return <p className="empty">No routes to display.</p>;

  return <table aria-labelledby="flows-title">
    <thead>
      <tr>
        <th scope="col">Pickup zone</th>
        <th scope="col"><span className="sr-only">Direction</span></th>
        <th scope="col">Drop-off zone</th>
        <th scope="col">Trips</th>
      </tr>
    </thead>
    <tbody>{routes.map(route => <tr key={`${route.pickup_zone_id}|${route.dropoff_zone_id}`}>
      <td>{route.pickup}</td>
      <td><Icon name="arrow" /></td>
      <td>{route.dropoff}</td>
      <td>{count.format(route.trips)}</td>
    </tr>)}</tbody>
  </table>;
}

export function FlowPanel({ data, filterKey, loading, zone, onSelectZone }) {
  const [mode, setMode] = useState('map');

  return <section className="panel routes" id="flows" aria-labelledby="flows-title">
    <header className="panel-heading">
      <div><h2 id="flows-title">Pickup &amp; drop-off flows</h2><p>{descriptions[mode]}</p></div>
      <select aria-label="Flow view" value={mode} onChange={event => setMode(event.target.value)}>
        <option value="map">Zone map</option><option value="boroughs">Borough flows</option><option value="routes">Top routes</option>
      </select>
    </header>
    {mode === 'map' && <TripMap key={filterKey} routes={data?.map_routes || []} zones={data?.zones || []}
      zone={zone} onSelectZone={onSelectZone} loading={loading} />}
    {mode === 'boroughs' && <BoroughFlows key={filterKey} flows={data?.flows || []} />}
    {mode === 'routes' && <TopRoutes routes={data?.routes || []} />}
  </section>;
}
