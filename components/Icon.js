const paths = {
  home: "M3 11l9-8 9 8M5 10v10h14V10",
  list: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01",
  pie: "M21 12A9 9 0 1112 3v9h9z",
  target: "M12 21a9 9 0 100-18 9 9 0 000 18zM12 17a5 5 0 100-10 5 5 0 000 10zM12 13a1 1 0 100-2 1 1 0 000 2z",
  bank: "M3 10l9-6 9 6M5 10v8M9 10v8M15 10v8M19 10v8M3 21h18",
  trend: "M3 17l6-6 4 4 8-8M15 7h6v6",
  cart: "M6 6h15l-2 9H8L6 3H3M9 20h.01M18 20h.01",
  wallet: "M3 7h16a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h12M16 14h.01",
  debt: "M12 2v20M17 6H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  piggy: "M19 11c0-3-3-5-7-5S5 8 5 11c0 2 1 3.5 2.5 4.5V19h3v-1.5h3V19h3v-3.5c1.5-.8 2.5-2.3 2.5-4.5zM15 10h.01M2 10c1 0 2 1 3 2",
  out: "M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9",
  up: "M7 17L17 7M8 7h9v9",
  down: "M7 7l10 10M17 8v9H8",
  shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z",
  gold: "M12 6c4.4 0 8 1 8 2.5S16.4 11 12 11 4 10 4 8.5 7.6 6 12 6zM4 8.5v4C4 14 7.6 15 12 15s8-1 8-2.5v-4M4 12.5v4C4 18 7.6 19 12 19s8-1 8-2.5v-4",
  candle: "M7 4v16M17 4v16M5 8h4v6H5zM15 6h4v9h-4z",
  layers: "M12 3l9 5-9 5-9-5 9-5zM3 13l9 5 9-5",
  lock: "M6 11h12v9H6zM8 11V8a4 4 0 018 0v3",
  spark: "M12 3l2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3z",
  calendar: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
  chevL: "M15 6l-6 6 6 6",
  chevR: "M9 6l6 6-6 6",
  grid: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  swap: "M4 8h14l-3-3M20 16H6l3 3",
  moon: "M20 14.5A8 8 0 019.5 4 8 8 0 1020 14.5z",
  sun: "M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5",
  trash: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
  search: "M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-4-4",
  utensils: "M7 3v8M4 3v5a3 3 0 003 3M10 3v5a3 3 0 01-3 3M7 11v10M17 21V3c-2 2-3 5-3 8h3",
  bus: "M5 4h14a1 1 0 011 1v11H4V5a1 1 0 011-1zM4 11h16M7 20v-4M17 20v-4M8 14h.01M16 14h.01",
  receipt: "M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6",
  bag: "M5 8h14l-1 12H6zM9 8V6a3 3 0 016 0v2",
  heart: "M12 20s-7-4.5-7-10a4 4 0 017-2.5A4 4 0 0119 10c0 5.5-7 10-7 10z",
  film: "M4 5h16v14H4zM8 5v14M16 5v14M4 9h4M4 15h4M16 9h4M16 15h4",
  book: "M5 4h10a3 3 0 013 3v13H8a3 3 0 01-3-3zM5 17a3 3 0 013-3h10",
  card: "M3 6h18v12H3zM3 10h18M7 15h3",
  dots: "M6 12h.01M12 12h.01M18 12h.01",
  briefcase: "M4 8h16v11H4zM9 8V5h6v3M4 13h16",
  gift: "M4 9h16v4H4zM6 13v7h12v-7M12 9v11M12 9c-2 0-4-1-4-3s3-2 4 1c1-3 4-3 4-1s-2 3-4 3z",
  store: "M4 9l1-5h14l1 5M4 9a2.5 2.5 0 005 0 2.5 2.5 0 006 0 2.5 2.5 0 005 0M5 12v8h14v-8",
  check: "M5 12l5 5 9-10",
  clock: "M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l3 2",
  bars: "M5 20V10M12 20V4M19 20v-8",
  user: "M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 3.5-6 8-6s8 2 8 6",
  menu: "M4 7h16M4 12h16M4 17h16",
};

export default function Icon({ name, size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  );
}
