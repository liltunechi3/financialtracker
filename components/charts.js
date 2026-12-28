export const compact = (n) => {
  const a = Math.abs(n);
  const s = a >= 1e9 ? `${+(a / 1e9).toFixed(1)}M` : a >= 1e6 ? `${+(a / 1e6).toFixed(1)}jt` : a >= 1e3 ? `${Math.round(a / 1e3)}rb` : `${Math.round(a)}`;
  return (n < 0 ? "-" : "") + s;
};

// Pemasukan (hitam) vs pengeluaran (abu) per bulan; bulan terakhir (terpilih) disorot.
export function Bars({ data }) {
  const W = 460, H = 230, L = 40, T = 10, B = 28;
  const max = Math.max(1_000_000, ...data.flatMap((d) => [d.income, d.expense]));
  const slot = (W - L) / data.length;
  const bw = Math.min(22, slot / 3);
  const h = (v) => (v / max) * (H - T - B);
  const last = data.length - 1;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label="Pemasukan dan pengeluaran per bulan">
      {[0, 0.5, 1].map((f) => (
        <g key={f}>
          <line x1={L} x2={W} y1={H - B - f * (H - T - B)} y2={H - B - f * (H - T - B)} className="grid" />
          <text x={L - 8} y={H - B - f * (H - T - B) + 4} textAnchor="end" className="axis">{compact(max * f)}</text>
        </g>
      ))}
      {data.map((d, i) => {
        const cx = L + slot * i + slot / 2;
        return (
          <g key={d.key}>
            {i === last && <rect x={cx - slot / 2 + 4} y={T - 4} width={slot - 8} height={H - T - B + 4} rx="12" className="hl" />}
            <rect x={cx - bw - 2} y={H - B - h(d.income)} width={bw} height={h(d.income)} rx="6" className="bar-in"><title>{`${d.label} pemasukan`}</title></rect>
            <rect x={cx + 2} y={H - B - h(d.expense)} width={bw} height={h(d.expense)} rx="6" className="bar-out"><title>{`${d.label} pengeluaran`}</title></rect>
            <text x={cx} y={H - 8} textAnchor="middle" className={i === last ? "axis axis-on" : "axis"}>{d.label}</text>
          </g>
        );
      })}
    </svg>
  );
}

// Cincin progres hari dalam bulan: "HARI 26" dengan busur sepanjang 26/31.
export function DayRing({ day, days, cap = "HARI" }) {
  const R = 44, C = 2 * Math.PI * R;
  const p = days > 0 ? Math.max(0, Math.min(1, day / days)) : 0;
  return (
    <svg viewBox="0 0 120 120" className="ring" role="img" aria-label={`${cap} ${day} dari ${days}`}>
      <circle cx="60" cy="60" r={R} fill="none" className="ring-track" strokeWidth="11" />
      <circle cx="60" cy="60" r={R} fill="none" className="ring-val" strokeWidth="11" strokeLinecap="round"
        strokeDasharray={`${p * C} ${C}`} transform="rotate(-90 60 60)" />
      <text x="60" y="52" className="ring-cap">{cap}</text>
      <text x="60" y="80" className="ring-text" fontSize="30">{day}</text>
    </svg>
  );
}

// Batang tersegmentasi: kontribusi tiap kategori, dari yang paling gelap ke paling terang.
export function SegBar({ items }) {
  const total = items.reduce((a, c) => a + c.value, 0);
  if (total <= 0) return null;
  return (
    <div className="segbar" aria-hidden="true">
      {items.map((c, i) => (
        <i key={c.label} title={c.label} style={{ width: `${(c.value / total) * 100}%`, opacity: Math.max(0.14, 1 - i * 0.42) }} />
      ))}
    </div>
  );
}
