/* ================= icônes & logo ================= */
const IC = {
  home:'<path d="M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  pack:'<path d="M6 6l1.5-2.5L9 6l1.5-2.5L12 6l1.5-2.5L15 6l1.5-2.5L18 6v15H6z"/><path d="m12 10.2 1.2 2.4 2.6.4-1.9 1.8.5 2.6-2.4-1.3-2.4 1.3.5-2.6-1.9-1.8 2.6-.4z"/>',
  album:'<rect x="3" y="4" width="8" height="16" rx="1.5"/><rect x="13" y="4" width="8" height="16" rx="1.5"/><path d="M5.5 15h3M15.5 15h3"/>',
  map:'<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>',
  more:'<circle cx="6" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="18" cy="12" r="1.6"/>',
  dex:'<path d="M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h10M9 8h5"/>',
  odds:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  gear:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  shield:'<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
  market:'<path d="M3 9 5 4h14l2 5M3 9h18v2a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0zM5 13v7h14v-7"/>',
  swap:'<path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>',
  trophy:'<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H4v1a4 4 0 0 0 4 4M16 6h4v1a4 4 0 0 1-4 4M12 13v4M8 21h8M9 17h6v4H9z"/>',
  target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
  spark:'<path d="M12 3c.6 4.6 2.4 6.4 7 7-4.6.6-6.4 2.4-7 7-.6-4.6-2.4-6.4-7-7 4.6-.6 6.4-2.4 7-7zM19 16c.3 1.6.9 2.2 2.5 2.5-1.6.3-2.2.9-2.5 2.5-.3-1.6-.9-2.2-2.5-2.5 1.6-.3 2.2-.9 2.5-2.5z"/>',
  bag:'<path d="M5 8h14l-1 13H6zM9 8V6a3 3 0 0 1 6 0v2"/>',
  user:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  lock:'<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  sndon:'<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>',
  sndoff:'<path d="M4 9v6h4l5 4V5L8 9z"/><path d="m17 9 5 5M22 9l-5 5"/>',
  star:'<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  x:'<path d="M6 6l12 12M18 6 6 18"/>',
  flip:'<path d="M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5"/>',
  recycle:'<path d="M7 19H4l3-5M17 19h3l-3-5M9 5l3-3 3 3M8.5 13 12 7l3.5 6M7 19h10"/>',
  hammer:'<path d="M14 6 18 10M3 21l9-9M12.5 4.5l7 7-2.5 2.5-7-7z"/>',
  eye:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>'};
const ico = (n, w = 1.8) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]}</svg>`;
const COIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="url(#gG)"/><circle cx="12" cy="12" r="7.6" fill="none" stroke="#7a5216" stroke-width="1"/><path d="M10 16.5V7.5h5.2M10 12h4" stroke="#5a3a0c" stroke-width="2" fill="none" stroke-linecap="round"/></svg>';
const EMBLEM = '<svg class="em" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" fill="#0b1438" stroke="url(#gG)" stroke-width="4"/><circle cx="50" cy="50" r="39" fill="#15225e"/><path d="M16.5 70Q33 60 50 66Q67 60 83.5 70A39 39 0 0 1 16.5 70Z" fill="#2c4fb8"/><path d="M22 72V57l9-8 9 8v15z" fill="#f4d98a"/><path d="M19.5 58.5 31 48l11.5 10.5" fill="none" stroke="#b07d2a" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/><rect x="28" y="61" width="6" height="7" rx="1.2" fill="#7a5216"/><path d="M44 72V45l6-5.5 6 5.5v27z" fill="#fff1c4"/><path d="M50 13 57.5 41h-15z" fill="#e8c46a"/><path d="M50 6v9M46.5 9.5h7" stroke="#fff6d8" stroke-width="2.2" stroke-linecap="round"/><circle cx="50" cy="51" r="3.3" fill="#b07d2a"/><path d="M47 72v-8a3 3 0 0 1 6 0v8z" fill="#7a5216"/><path d="M60 72V59l8-7 8 7v13z" fill="#e8c46a"/><path d="M57.5 60.5 68 51l10.5 9.5" fill="none" stroke="#b07d2a" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/><rect x="65" y="62" width="6" height="6" rx="1.2" fill="#fff6d8"/><path d="M80 17c.8 4 2 5.2 6 6-4 .8-5.2 2-6 6-.8-4-2-5.2-6-6 4-.8 5.2-2 6-6z" fill="#fff"/></svg>';
const gem = '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M5 .5 9 2.8v4.4L5 9.5 1 7.2V2.8z" fill="currentColor"/></svg>';
const gems = r => gem.repeat(r + 1);

