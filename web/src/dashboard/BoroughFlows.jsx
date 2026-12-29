import React, { useState } from 'react';
import { Icon } from '../components/Icon.jsx';
import { count } from './format.js';

const boroughColors = {
  Manhattan: '#79edb7', Queens: '#93b4f2', Brooklyn: '#d8e482', Bronx: '#beadef',
  'Staten Island': '#d6a385', 'Newark Airport': '#7fa4a1', Unspecified: '#83938d',
};

function makeFlowLayout(flows, side, order, total) {
  const counts = new Map();
  for (const flow of flows) counts.set(flow[side], (counts.get(flow[side]) || 0) + flow.trips);
  const present = order.filter(name => counts.has(name));
  const usable = 172 - 21 * present.length;
  const positions = new Map();
  let top = 5;
  for (const name of present) {
    const height = 14 + usable * counts.get(name) / total;
    positions.set(name, { top, height, cursor: top + 2, sum: counts.get(name) });
    top += height + 7;
  }
  return positions;
}

export function BoroughFlows({ flows }) {
  const [active, setActive] = useState(null);
  const row = flows.find(flow => `${flow.pickup}|${flow.dropoff}` === active) || flows[0];
  if (!row) return <p className="empty">No pickup and drop-off flows to display.</p>;

  const total = flows.reduce((sum, flow) => sum + flow.trips, 0);
  const order = [...new Set([...Object.keys(boroughColors), ...flows.flatMap(flow => [flow.pickup, flow.dropoff])])];
  const pickups = makeFlowLayout(flows, 'pickup', order, total);
  const dropoffs = makeFlowLayout(flows, 'dropoff', order, total);
  const links = flows.map(flow => {
    const source = pickups.get(flow.pickup);
    const target = dropoffs.get(flow.dropoff);
    const start = source.cursor;
    const end = target.cursor;
    const startWidth = (source.height - 4) * flow.trips / source.sum;
    const endWidth = (target.height - 4) * flow.trips / target.sum;
    source.cursor += startWidth;
    target.cursor += endWidth;
    return { ...flow, start, end, startWidth, endWidth, key: `${flow.pickup}|${flow.dropoff}` };
  });
  const paint = name => boroughColors[name] || boroughColors.Unspecified;
  return <div className="flows">
    <div className="flow-axis"><span>Pickup</span><span>Drop-off</span></div>
    <svg viewBox="0 0 580 183" className="flow-chart" aria-label="Directional trips by pickup and drop-off borough" role="group">
      {links.map(link => {
        const key = `${row.pickup}|${row.dropoff}`;
        const isActive = link.key === key;
        const { start, end, startWidth, endWidth } = link;
        const shape = `M 125 ${start} C 255 ${start} 325 ${end} 455 ${end} L 455 ${end + endWidth} C 325 ${end + endWidth} 255 ${start + startWidth} 125 ${start + startWidth} Z`;
        return <path key={link.key} d={shape} fill={paint(link.pickup)}
          className={isActive ? 'flow-link active' : 'flow-link'} role="button" tabIndex="0"
          aria-label={`${link.pickup} to ${link.dropoff}, ${count.format(link.trips)} trips`}
          onMouseEnter={() => setActive(link.key)} onMouseLeave={() => setActive(null)}
          onFocus={() => setActive(link.key)} onBlur={() => setActive(null)} onClick={() => setActive(link.key)}
          onKeyDown={event => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              setActive(link.key);
            }
          }} />;
      })}
      {[[pickups, true], [dropoffs, false]].map(([positions, left]) =>
        <g key={left ? 'pickup' : 'dropoff'} aria-hidden="true">
          {[...positions].map(([name, node]) =>
            <g key={name}><rect x={left ? 117 : 455} y={node.top} width="8" height={node.height} rx="2" fill={paint(name)} />
              <text x={left ? 105 : 475} y={node.top + node.height / 2} textAnchor={left ? 'end' : 'start'} dominantBaseline="middle">{name}</text>
            </g>)}
        </g>
      )}
    </svg>
    <p className="flow-readout"><span>{row.pickup} <Icon name="arrow" /> {row.dropoff}</span><strong>{count.format(row.trips)} trips</strong></p>
  </div>;
}
