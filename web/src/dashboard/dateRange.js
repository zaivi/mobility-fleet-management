const dateShort = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const dateFull = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

export function dateLabel(start, end) {
  if (start === end) return dateFull.format(new Date(start));
  const left = start.slice(0, 4) === end.slice(0, 4) ? dateShort : dateFull;
  return `${left.format(new Date(start))} – ${dateFull.format(new Date(end))}`;
}

export function latestMonth({ first_date: firstDate, last_date: lastDate }) {
  const monthStart = `${lastDate.slice(0, 7)}-01`;
  return { start: firstDate > monthStart ? firstDate : monthStart, end: lastDate };
}
