import { useEffect, useState } from 'react';
import { fetchCoverage, fetchMetrics } from './api.js';
import { latestMonth } from './dateRange.js';

const initialState = {
  status: 'loading',
  coverage: null,
  filters: null,
  data: null,
  error: null,
  zone: '',
};

export function useDashboard() {
  const [state, setState] = useState(initialState);
  const { status, filters } = state;

  useEffect(() => {
    if (status !== 'loading') return;
    const controller = new AbortController();
    const { signal } = controller;

    function finishRequest(update) {
      if (signal.aborted) return;
      setState(current => {
        if (current.status !== 'loading' || current.filters !== filters) return current;
        return { ...current, ...update };
      });
    }

    async function load() {
      try {
        if (filters) {
          const data = await fetchMetrics(filters, signal);
          finishRequest({ data, status: 'ready' });
        } else {
          const coverage = await fetchCoverage(signal);
          const defaults = coverage.last_date ? { ...latestMonth(coverage), service: 'all' } : null;
          finishRequest({ coverage, filters: defaults, status: defaults ? 'loading' : 'ready' });
        }
      } catch (error) {
        finishRequest({ status: 'error', error: error.message });
      }
    }

    load();
    return () => controller.abort();
  }, [filters, status]);

  function updateFilters(update) {
    setState(current => {
      if (!current.filters) return current;
      const filters = { ...current.filters, ...update };
      if (filters.start === current.filters.start &&
        filters.end === current.filters.end &&
        filters.service === current.filters.service) return current;
      return { ...current, filters, status: 'loading', data: null, error: null, zone: '' };
    });
  }

  function selectZone(zone) {
    setState(current => current.zone === zone ? current : { ...current, zone });
  }

  function retry() {
    setState(current => current.status === 'error' ? { ...current, status: 'loading', error: null } : current);
  }

  return { ...state, updateFilters, selectZone, retry };
}
