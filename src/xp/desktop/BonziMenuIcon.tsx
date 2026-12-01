import React from 'react';

/** A tiny purple gorilla for BonziBUDDY's entry in the desktop's New menu. */
export function BonziMenuIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" style={{ display: 'block' }}>
      <circle cx="8" cy="8" r="7" fill="#7a4fc9" stroke="#4b2a8a" />
      <ellipse cx="8" cy="10" rx="4.6" ry="3.6" fill="#c9b0f2" />
      <circle cx="5.8" cy="6.4" r="1.7" fill="#fff" />
      <circle cx="10.2" cy="6.4" r="1.7" fill="#fff" />
      <circle cx="6.1" cy="6.6" r="0.8" fill="#000" />
      <circle cx="9.9" cy="6.6" r="0.8" fill="#000" />
      <path d="M6 11.2q2 1.4 4 0" fill="none" stroke="#4b2a8a" strokeWidth="0.9" strokeLinecap="round" />
    </svg>
  );
}
