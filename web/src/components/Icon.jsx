import React from 'react';

export function Icon({ name, className = '' }) {
  return <svg className={`icon ${className}`} aria-hidden="true"><use href={`#i-${name}`} /></svg>;
}
