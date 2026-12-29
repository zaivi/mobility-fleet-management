import React, { useId, useState } from 'react';
import streetBasemap from '../../assets/nyc-street-basemap.webp';
import { taxiZones } from '../../taxi-zones.js';
import { Icon } from '../components/Icon.jsx';
import { count } from './format.js';

const centers = new Map(taxiZones.map(([id, x, y]) => [id, { x, y }]));
const boroughLabels = [
  ['Manhattan', 300, 110], ['Bronx', 387, 66], ['Queens', 437, 154],
  ['Brooklyn', 339, 219], ['Staten Island', 216, 278],
  ['Jersey City', 257, 150],
];

function connection(route) {
  const start = centers.get(route.pickup_zone_id);
  const end = centers.get(route.dropoff_zone_id);
  if (!start || !end) return null;
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const cx = (start.x + end.x) / 2 - dy * 0.23;
  const cy = (start.y + end.y) / 2 + dx * 0.23;
  const midpoint = { x: (start.x + 2 * cx + end.x) / 4, y: (start.y + 2 * cy + end.y) / 4 };
  const angle = Math.atan2(dy, dx) * 180 / Math.PI;
  const key = `${route.pickup_zone_id}-${route.dropoff_zone_id}`;
  return { ...route, key, start, end, midpoint, angle, path: `M ${start.x} ${start.y} Q ${cx} ${cy} ${end.x} ${end.y}` };
}

function overviewView(edges, selectedCenter) {
  const points = edges.flatMap(edge => [edge.start, edge.end]);
  if (selectedCenter) points.push(selectedCenter);
  const left = Math.min(170, ...points.map(point => point.x - 19));
  const top = Math.min(41, ...points.map(point => point.y - 19));
  const right = Math.max(495, ...points.map(point => point.x + 19));
  const bottom = Math.max(250, ...points.map(point => point.y + 19));
  return `${left} ${top} ${right - left} ${bottom - top}`;
}

function detailView({ start, end }) {
  const cx = (start.x + end.x) / 2;
  const cy = (start.y + end.y) / 2;
  const width = Math.max(115, Math.abs(start.x - end.x) + 62, (Math.abs(start.y - end.y) + 64) * 1.3);
  const height = width / 1.3;
  return `${cx - width / 2} ${cy - height / 2} ${width} ${height}`;
}

export function TripMap({ routes, zones, zone, onSelectZone, loading }) {
  const [selectedKey, setSelectedKey] = useState(null);
  const [focused, setFocused] = useState(false);
  const labelId = useId();
  const gradientId = useId();
  const edges = routes.map(connection).filter(Boolean);
  const activeIndex = Math.max(0, edges.findIndex(edge => edge.key === selectedKey));
  const active = edges[activeIndex];
  const byId = new Map(zones.map(item => [String(item.zone_id), item]));
  const selectedZone = byId.get(zone);
  const view = focused && active ? detailView(active) : overviewView(edges, centers.get(selectedZone?.zone_id));
  function move(delta) {
    const index = (activeIndex + delta + edges.length) % edges.length;
    setSelectedKey(edges[index].key);
  }

  return <div className="map">
    <div className="map-canvas">
      <svg viewBox={view} role="group" aria-labelledby={labelId}>
        <title id={labelId}>NYC street map with cross-borough pickup and drop-off connections</title>
        {active && <defs>
          <linearGradient id={gradientId} gradientUnits="userSpaceOnUse"
            x1={active.start.x} y1={active.start.y} x2={active.end.x} y2={active.end.y}>
            <stop stopColor="#4bffe6" /><stop offset="1" stopColor="#dcff82" />
          </linearGradient>
        </defs>}
        <g aria-hidden="true" fillRule="evenodd">
          <image href={streetBasemap} x="-95" y="-60" width="865" height="465" pointerEvents="none" />
          {taxiZones.map(([id, , , path]) => {
            const key = String(id);
            const item = byId.get(key);
            const endpoint = active?.pickup_zone_id === id || active?.dropoff_zone_id === id;
            return <path className={`map-zone${endpoint ? ' endpoint' : ''}${item ? ' selectable' : ''}${zone === key ? ' selected' : ''}`}
              key={id} data-zone-id={id} d={path} onClick={item ? () => onSelectZone(zone === key ? '' : key) : undefined}>
              {item && <title>{item.name} · {count.format(item.trips)} pickups</title>}
            </path>;
          })}
          {boroughLabels.map(([name, x, y]) =>
            <text className="map-label" key={name} x={x} y={y} textAnchor="middle">{name}</text>)}
        </g>
        {[...edges].reverse().map((edge, inverseIndex) => {
          const index = edges.length - 1 - inverseIndex;
          const isActive = edge === active;
          return <g className={`map-edge${isActive ? ' is-active' : ''}${index % 3 === 2 ? ' lime' : ''}`}
            key={edge.key}
            tabIndex={focused && !isActive ? -1 : 0} role="button" aria-pressed={isActive}
            aria-label={`${edge.pickup} to ${edge.dropoff}, ${count.format(edge.trips)} trips`}
            onClick={() => setSelectedKey(edge.key)} onKeyDown={event => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                setSelectedKey(edge.key);
              }
            }}>
            <path className="edge-halo" d={edge.path} />
            <path className="edge-trace" d={edge.path} stroke={isActive ? `url(#${gradientId})` : 'currentColor'} />
            {isActive && <path className="edge-arrow" d="M-3 -3 1 0 -3 3"
              transform={`translate(${edge.midpoint.x} ${edge.midpoint.y}) rotate(${edge.angle})`} />}
            <path className="edge-hit" d={edge.path} />
            <circle className="map-dot pickup" cx={edge.start.x} cy={edge.start.y} r="3" />
            <circle className="map-dot dropoff" cx={edge.end.x} cy={edge.end.y} r="3" />
          </g>;
        })}
      </svg>
      <div className="map-region">
        <Icon name="pin" />
        <span aria-live="polite">{selectedZone?.name || 'New York City'}</span>
        {selectedZone && <button className="map-clear" type="button" aria-label="Clear pickup zone"
          onClick={() => onSelectZone('')}><Icon name="close" /></button>}
      </div>
      {active && <button className="map-zoom icon-button" type="button"
        aria-label={focused ? 'Show the full city' : 'Zoom to selected connection'}
        onClick={() => setFocused(value => !value)}><Icon name={focused ? 'minimize' : 'maximize'} /></button>}
      <div className="map-key">
        <div className="map-legend"><span><i />Pickup</span><span><i />Drop-off</span></div>
        <a className="map-credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a>
      </div>
    </div>
    <div className="map-inspector">
      {active ? <>
        <div className="map-connection" aria-live="polite">
          <span className="map-connection-icon"><Icon name="route" /></span>
          <div>
            <strong>{active.pickup} <Icon name="arrow" /> {active.dropoff}</strong>
            <small>{count.format(active.trips)} trips <span>·</span> Zone centers</small>
          </div>
        </div>
        {edges.length > 1 && <div className="map-pager">
          <button className="icon-button" type="button" aria-label="Previous connection" onClick={() => move(-1)}>
            <Icon name="right" className="previous" />
          </button>
          <span>{activeIndex + 1} / {edges.length}</span>
          <button className="icon-button" type="button" aria-label="Next connection" onClick={() => move(1)}>
            <Icon name="right" />
          </button>
        </div>}
      </> : <p>{loading ? 'Loading trip connections…' : 'No cross-borough connections for this selection.'}</p>}
    </div>
  </div>;
}
