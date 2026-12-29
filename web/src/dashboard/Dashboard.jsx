import React, { useRef } from 'react';
import { Icon } from '../components/Icon.jsx';
import { Sidebar } from '../components/Sidebar.jsx';
import { metricsQuery } from './api.js';
import { DashboardFilters } from './DashboardFilters.jsx';
import { DemandChart } from './DemandChart.jsx';
import { FlowPanel } from './FlowPanel.jsx';
import { count } from './format.js';
import { RevenuePanel } from './RevenuePanel.jsx';
import { SummaryMetrics } from './SummaryMetrics.jsx';
import { TopZones } from './TopZones.jsx';
import { useDashboard } from './useDashboard.js';

export function Dashboard() {
  const { coverage, filters, data, error, status, zone, updateFilters, selectZone, retry } = useDashboard();
  const demandChart = useRef(null);
  const pickupZoneSelect = useRef(null);
  const loading = status === 'loading';
  const filterKey = filters ? metricsQuery(filters) : '';
  const empty = status === 'ready' && !data?.trips;
  let notice = error;
  if (loading) notice = 'Loading trip data…';
  if (empty) notice = filters ? 'No trips found for the selected filters.' : 'No trip data is available in the lakehouse.';

  function inspectZone(id) {
    const next = id === zone ? '' : id;
    selectZone(next);
    const chart = demandChart.current;
    if (next && chart?.getBoundingClientRect().bottom < 0) {
      pickupZoneSelect.current?.focus({ preventScroll: true });
      chart.scrollIntoView({ block: 'start' });
    }
  }

  return <div className="shell">
    <a className="skip" href="#overview">Skip to dashboard</a>
    <Sidebar />
    <div className="workspace">
      <div className="topline">
        <div className="breadcrumb">Fleet analytics <Icon name="right" /> <strong>Overview</strong></div>
        <span className={`source-status${error ? ' offline' : ''}`}>
          <i />{error ? 'Lakehouse unavailable' : coverage ? 'Lakehouse connected' : 'Connecting to lakehouse'}
        </span>
      </div>
      <main id="overview" tabIndex={-1}>
        <header className="intro">
          <div><h1>Fleet overview</h1><p>Taxi demand, trip flows and fare revenue across New York City.</p></div>
          <DashboardFilters coverage={coverage} filters={filters} onChange={updateFilters} />
        </header>
        {notice && <div className="notice">
          <span role="status">{notice}</span>
          {error && <button type="button" onClick={retry}>Retry</button>}
        </div>}
        <p className="sr-only" role="status">{data?.trips ? `${count.format(data.trips)} trips loaded.` : ''}</p>
        <div aria-busy={loading}>
          <SummaryMetrics data={data} />
          <div className="analysis-grid">
            <DemandChart key={filterKey} data={data} selected={zone} onSelectZone={selectZone}
              chartRef={demandChart} selectRef={pickupZoneSelect} />
            <FlowPanel data={data} filterKey={filterKey} loading={loading} zone={zone} onSelectZone={selectZone} />
            <TopZones data={data} selected={zone} onSelectZone={inspectZone} />
            <RevenuePanel data={data} />
          </div>
        </div>
        <footer className="footer"><span>Source · NYC TLC Trip Record Data</span><span>Apache Polaris · Iceberg · DataFusion</span></footer>
      </main>
    </div>
  </div>;
}
