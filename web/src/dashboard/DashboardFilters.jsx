import React, { useId, useRef } from 'react';
import { Icon } from '../components/Icon.jsx';
import { dateLabel, latestMonth } from './dateRange.js';

const taxiTypes = [['all', 'All taxis'], ['yellow', 'Yellow'], ['green', 'Green']];

function DateFilter({ filters, coverage, onApply }) {
  const dialog = useRef(null);
  const form = useRef(null);
  const titleId = useId();

  function open() {
    form.current.reset();
    form.current.elements.endDate.setCustomValidity('');
    dialog.current.showModal();
  }

  function useLatestMonth() {
    const { start, end } = latestMonth(coverage);
    const { startDate, endDate } = form.current.elements;
    startDate.value = start;
    endDate.value = end;
    endDate.setCustomValidity('');
  }

  function submit(event) {
    event.preventDefault();
    const { startDate, endDate } = event.currentTarget.elements;
    if (startDate.value > endDate.value) {
      endDate.setCustomValidity('End date must be on or after start date.');
      endDate.reportValidity();
      return;
    }
    onApply({ start: startDate.value, end: endDate.value });
    dialog.current.close();
  }

  return <>
    <button className="date-trigger" type="button" aria-haspopup="dialog" onClick={open} disabled={!filters}>
      <Icon name="calendar" /><span>{filters ? dateLabel(filters.start, filters.end) : 'Date range'}</span><Icon name="down" className="down" />
    </button>
    <dialog ref={dialog} aria-labelledby={titleId}>
      <form ref={form} onSubmit={submit} onChange={event => event.currentTarget.elements.endDate.setCustomValidity('')}>
        <h2 id={titleId}>Pickup date range</h2>
        {coverage?.last_date && <p>Loaded data · {dateLabel(coverage.first_date, coverage.last_date)}</p>}
        <div className="date-fields">
          <label>Start date<input name="startDate" type="date" required defaultValue={filters?.start ?? ''} /></label>
          <label>End date<input name="endDate" type="date" required defaultValue={filters?.end ?? ''} /></label>
        </div>
        <div className="date-actions">
          <button type="button" onClick={useLatestMonth}>Latest month</button>
          <button type="button" onClick={() => dialog.current.close()}>Cancel</button>
          <button className="primary" type="submit">Apply</button>
        </div>
      </form>
    </dialog>
  </>;
}

export function DashboardFilters({ coverage, filters, onChange }) {
  return <div className="filters">
    <DateFilter coverage={coverage} filters={filters} onApply={onChange} />
    <fieldset className="taxi-switch" disabled={!filters}>
      <legend className="sr-only">Taxi type</legend>
      {taxiTypes.map(([value, label]) =>
        <label key={value}>
          <input type="radio" name="service" value={value} checked={(filters?.service || 'all') === value}
            onChange={() => onChange({ service: value })} />
          <span>{value !== 'all' && <i className={value} />}{label}</span>
        </label>
      )}
    </fieldset>
  </div>;
}
