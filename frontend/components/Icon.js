const P = {
  table: 'M3 7h18v3H3z M5 10v9 M19 10v9 M5 14.5h14',
  cloche: 'M3 18h18 M5 18a7 7 0 0 1 14 0 M12 9V7 M10.5 7h3',
  chef: 'M7 13.5a3.5 3.5 0 1 1 2-6.4 3.5 3.5 0 0 1 6 0 3.5 3.5 0 1 1 2 6.4V20H7z M7 16.5h10',
  receipt: 'M6 3h12v18l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5L6 21z M9 8h6 M9 12h6 M9 16h3',
  cal: 'M4 6h16v14H4z M4 10h16 M8 3v4 M16 3v4',
  chart: 'M5 20v-7 M10 20V8 M15 20v-5 M20 20V5 M3 20h18',
  grid: 'M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M13 13h7v7h-7z',
  pizza: 'M12 21 3.5 6.6a16 16 0 0 1 17 0z M5.3 9.6a13 13 0 0 1 13.4 0 M10 12.5h.01 M14 13h.01 M12 16.5h.01',
  cup: 'M4 8h13v5a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6z M17 10h1.5a2.5 2.5 0 0 1 0 5H17 M8 3v2.5 M12 3v2.5',
  fries: 'M6 10h12l-1.5 10h-9z M8.5 10 7.5 4 M11.5 10V3 M14.5 10l1-6 M17 10l1.2-4',
  cake: 'M4 21h16 M5 21v-7h14v7 M5 16c2 1.5 4 1.5 7 0s5-1.5 7 0 M12 14v-3 M12 8.5a1.5 1.5 0 0 0 1.5-1.5C13.5 6 12 4 12 4s-1.5 2-1.5 3A1.5 1.5 0 0 0 12 8.5z',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21a8 8 0 0 1 16 0',
  users: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z M2.5 20a6.5 6.5 0 0 1 13 0 M16 4.3a3.5 3.5 0 0 1 0 6.4 M18 14a6.5 6.5 0 0 1 3.5 6',
  plus: 'M12 5v14 M5 12h14',
  minus: 'M5 12h14',
  edit: 'M4 20h4L19 9l-4-4L4 16z M13 7l4 4',
  check: 'M5 12.5l4.5 4.5L19 7',
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 7v5l3 2',
  crown: 'M4 19h16 M4 16 3 6.5l5 4 4-6 4 6 5-4-1 9.5z',
  logout: 'M15 4h4v16h-4 M10 8l-4 4 4 4 M6 12h10',
  sliders: 'M4 7h9 M17 7h3 M4 17h3 M11 17h9 M15 5v4 M9 15v4',
  x: 'M6 6l12 12 M18 6 6 18',
  key: 'M14.5 4a5.5 5.5 0 1 1-4.9 8L4 17.6V20h3v-2h2v-2l1.6-1.6A5.5 5.5 0 0 1 14.5 4z M16 8h.01',
  trash: 'M5 7h14 M9 7V4h6v3 M7 7l1 13h8l1-13',
  mail: 'M3 6h18v12H3z M3 7l9 6 9-6',
  lock: 'M6 11h12v10H6z M8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  coins: 'M8 9c3.3 0 6-1.1 6-2.5S11.3 4 8 4 2 5.1 2 6.5 4.7 9 8 9z M2 6.5v4C2 11.9 4.7 13 8 13s6-1.1 6-2.5v-4 M10 14.8c.6.1 1.3.2 2 .2 3.3 0 6-1.1 6-2.5v-4 M14 10.5c2.3.3 4-.6 4-2',
  bag: 'M5 8h14l-1 13H6z M9 8V6a3 3 0 0 1 6 0v2',
  trophy: 'M8 4h8v5a4 4 0 0 1-8 0z M8 6H5a3 3 0 0 0 3 4 M16 6h3a3 3 0 0 1-3 4 M12 13v4 M8 20h8 M9 17h6',
  people: 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M2.5 19a5.5 5.5 0 0 1 11 0 M13 14.5a5.5 5.5 0 0 1 8.5 4.5',
  alert: 'M12 4 2.5 20h19z M12 10v4 M12 17h.01',
  bell: 'M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z M10 20h4',
  printer: 'M7 9V3h10v6 M5 9h14a2 2 0 0 1 2 2v6h-4 M3 17v-6a2 2 0 0 1 2-2 M7 14h10v7H7z',
  download: 'M12 4v11 M7 10l5 5 5-5 M4 20h16',
  home: 'M3 11 12 4l9 7 M5 9.5V20h5v-6h4v6h5V9.5',
  book: 'M12 6c-2-1.5-5-2-8-1.5V19c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V4.5c-3-.5-6 0-8 1.5z M12 6v14.5',
  box: 'M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z M3 7.5 12 12l9-4.5 M12 12v9',
  report: 'M5 20v-7 M10 20V8 M15 20v-5 M20 20V5 M3 20h18',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M19.4 13.5a7.6 7.6 0 0 0 0-3l2-1.6-2-3.4-2.4 1a7.5 7.5 0 0 0-2.6-1.5L14 2.5h-4l-.4 2.5a7.5 7.5 0 0 0-2.6 1.5l-2.4-1-2 3.4 2 1.6a7.6 7.6 0 0 0 0 3l-2 1.6 2 3.4 2.4-1a7.5 7.5 0 0 0 2.6 1.5l.4 2.5h4l.4-2.5a7.5 7.5 0 0 0 2.6-1.5l2.4 1 2-3.4z',
  dots: 'M5 12h.01 M12 12h.01 M19 12h.01',
  cutlery: 'M7 3v8 M4.5 3v5a2.5 2.5 0 0 0 5 0V3 M7 11v10 M16.5 21V3c-2 1-3 3.5-3 6.5V13h3',
  clipboard: 'M9 4h6v3H9z M7 5H5v16h14V5h-2 M8.5 11h7 M8.5 15h7 M8.5 18.5h4',
  bolt: 'M13 2 4 14h7l-1 8 9-12h-7z',
  person: 'M12 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z M5 20a7 7 0 0 1 14 0',
  chevron: 'M6 9l6 6 6-6',
  up: 'M12 19V5 M6 11l6-6 6 6',
  down: 'M12 5v14 M6 13l6 6 6-6',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z M20 20l-4-4',
  star: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z',
  film: 'M4 10h16v10H4z M4 10l1.5-5.5 15 3.5-1 2 M8.5 5.5 10 9.5 M13.5 6.5 15 10',
  smile: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M8.5 14a4.5 4.5 0 0 0 7 0 M9 9.5h.01 M15 9.5h.01',
  phone: 'M8 2.5h8a2 2 0 0 1 2 2v15a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-15a2 2 0 0 1 2-2z M11 18.5h2',
  qr: 'M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h2.5v2.5H14z M18 14h2 M14 19.5h2 M18 18h2v2h-1.5',
  cart: 'M3 4h2.2l2.2 11.2h10.3L20 7.5H6.4 M9 21a1.3 1.3 0 1 0 0-2.6A1.3 1.3 0 0 0 9 21z M17 21a1.3 1.3 0 1 0 0-2.6 1.3 1.3 0 0 0 0 2.6z',
  sparkle: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z M19 16l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z',
  pin: 'M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0C18.5 15.4 12 21 12 21z M12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
};

export default function Icon({ name, size = 20, stroke = 2 }) {
  return (
    <svg className="ic" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={P[name] || ''} />
    </svg>
  );
}

export function Logo({ width = 46 }) {
  return (
    <svg width={width} height={Math.round(width * 0.6)} viewBox="0 0 50 30" aria-hidden="true">
      <path d="M5 27a20 20 0 0 1 40 0" fill="none" stroke="#fff" strokeWidth="7" strokeDasharray="4.6 2.2" />
      <path d="M15 27a10 10 0 0 1 20 0z" fill="#fff" />
      <path d="M2 28.5h46" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}
