import React, { useSyncExternalStore } from 'react';
import { Icon } from './Icon.jsx';

const navigation = [
  ['overview', 'grid', 'Overview'],
  ['demand', 'chart', 'Zone demand'],
  ['flows', 'route', 'Trip flows'],
  ['revenue', 'wallet', 'Fare revenue'],
];

function subscribeToHashChange(listener) {
  window.addEventListener('hashchange', listener);
  return () => window.removeEventListener('hashchange', listener);
}

function getActiveSection() {
  return window.location.hash.slice(1) || 'overview';
}

export function Sidebar() {
  const activeSection = useSyncExternalStore(subscribeToHashChange, getActiveSection);

  return <aside className="sidebar">
    <a className="brand" href="#overview">
      <span className="brand-mark" aria-hidden="true"><svg viewBox="0 0 28 28"><path d="M5 20 12 7h5l-7 13H5Zm9 0 7-13h3l-7 13h-3Z" fill="currentColor" /></svg></span>
      <span>Tripline<small>Mobility analytics</small></span>
    </a>
    <p className="nav-label">Workspace</p>
    <nav aria-label="Dashboard sections">
      {navigation.map(([href, icon, label]) => <a key={href} href={`#${href}`} aria-current={activeSection === href ? 'location' : undefined}>
        <Icon name={icon} />{label}
      </a>)}
    </nav>
    <div className="source">
      <div className="source-icon"><Icon name="stack" /></div>
      <div><strong>NYC TLC Lakehouse</strong><small>Trip Record Data</small></div>
    </div>
  </aside>;
}
