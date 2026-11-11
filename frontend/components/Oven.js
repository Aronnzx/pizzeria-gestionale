/** Illustrazione del forno a legna con la pizza sulla pala (intestazione). */
export default function Oven({ height = 74 }) {
  return (
    <svg className="oven" height={height} viewBox="0 0 230 92" aria-hidden="true">
      <defs>
        <radialGradient id="fire" cx="50%" cy="85%" r="70%">
          <stop offset="0" stopColor="#ffe08a" />
          <stop offset=".45" stopColor="#ffa53a" />
          <stop offset="1" stopColor="#c8381c" />
        </radialGradient>
      </defs>
      {/* fumo */}
      <path d="M92 14c-4-4 4-6 0-10 M100 16c-4-5 5-7 1-12" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="2.4" strokeLinecap="round" />
      {/* camino */}
      <rect x="88" y="17" width="16" height="16" rx="2" fill="#a8432c" />
      {/* cupola */}
      <path d="M38 80c0-30 24-52 58-52s58 22 58 52z" fill="#cf6a49" />
      <path d="M38 80c0-30 24-52 58-52s58 22 58 52" fill="none" stroke="#a4402a" strokeWidth="2" />
      <g stroke="#b5533a" strokeWidth="1.3" fill="none" opacity=".8">
        <path d="M46 62h100 M41 72h110 M56 50h80 M70 40h52" />
        <path d="M66 50v12 M96 40v10 M126 50v12 M58 62v10 M86 62v10 M114 62v10 M140 62v10 M80 72v8 M110 72v8" />
      </g>
      {/* bocca con il fuoco */}
      <path d="M72 80V68a24 20 0 0 1 48 0v12z" fill="#3a1a12" />
      <path d="M80 80c-2-8 4-9 3-15 5 4 6 8 7 11 1-6 4-9 7-13 2 6 6 9 5 15 3-3 4-6 5-8 3 5 2 9 1 10z" fill="url(#fire)" />
      <rect x="30" y="78" width="132" height="8" rx="2" fill="#8f3a26" />
      {/* pala con la pizza */}
      <path d="M150 74h72a4 4 0 0 1 0 8h-72z" fill="#c08a52" />
      <ellipse cx="160" cy="74" rx="34" ry="11" fill="#d9a05f" />
      <ellipse cx="160" cy="72" rx="29" ry="9" fill="#efc27a" />
      <ellipse cx="160" cy="71.5" rx="24" ry="7" fill="#d5432b" />
      <g fill="#fff8ec">
        <ellipse cx="150" cy="70" rx="4.5" ry="2" />
        <ellipse cx="166" cy="73" rx="4.5" ry="2" />
        <ellipse cx="170" cy="68.5" rx="3.5" ry="1.6" />
        <ellipse cx="156" cy="74.5" rx="3" ry="1.3" />
      </g>
      <g fill="#3f8a3a">
        <path d="M158 68.5c3-2 6-1 7 0-3 2-5 1.5-7 0z" />
        <path d="M146 74c2.5-1.8 5-1 6 0-2.5 1.8-4.5 1.2-6 0z" />
      </g>
      {/* pomodorini e basilico */}
      <circle cx="18" cy="80" r="7" fill="#d63a26" />
      <circle cx="28" cy="83" r="5" fill="#e04a2f" />
      <path d="M14 74c3-2 6-1 7 1-3 1.5-5 1-7-1z" fill="#3f8a3a" />
      <path d="M2 84c4-4 9-3 11 0-4 3-8 2-11 0z" fill="#4b9a44" />
    </svg>
  );
}
