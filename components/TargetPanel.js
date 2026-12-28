import Link from "next/link";
import { rupiah, gram } from "@/lib/format";

const bar = (pct) => ({ width: `${Math.max(2, Math.min(pct, 100))}%` });

// Nilai menurut satuannya: Rp, gram, atau satuan bebas ("buku", "kg", ...).
export const fmtUnit = (unit, n) =>
  unit === "Rp" ? rupiah(n)
  : unit === "gram" ? gram(n)
  : `${Number(n || 0).toLocaleString("id-ID", { maximumFractionDigits: 3 })} ${unit}`;

// Satu target: nilai sekarang / target, bar, dan status.
export function TargetItem({ p }) {
  const f = (n) => fmtUnit(p.unit, n);
  return (
    <div className="titem">
      <div className="row">
        <span className="nm">{p.name} <span className="muted small">{p.year}</span></span>
        <span><b>{f(p.value)}</b> <span className="muted">/ {f(p.target)}</span></span>
      </div>
      <div className="bar"><i style={bar(p.pct)} /></div>
      <div className="lines">
        {p.done ? (
          <div className="pos small">Target tercapai</div>
        ) : p.monthsLeft === 0 ? (
          <div className="neg small">Tahun target sudah lewat, kurang {f(p.remaining)}</div>
        ) : (
          <>
            <div className="muted small">perlu {f(p.perMonth)} per bulan · {p.monthsLeft} bulan lagi</div>
            {(p.kind === "gold" || p.kind === "manual") && (
              !p.started
                ? <div className="muted small">mulai dihitung 1 Januari {p.year}, dari 0</div>
                : p.behind > 0
                  ? <div className="warn small">tertinggal {f(p.behind)} dari rencana</div>
                  : <div className="pos small">di jalur</div>
            )}
          </>
        )}
        {p.kind === "savings" && (
          <div className="muted small">
            {p.pct}% · {p.start > 0
              ? `mulai ${rupiah(p.start)}${p.startOn ? ` (${p.startOn})` : ""}, ditambah setoran bersih sesudahnya, termasuk beli emas`
              : `setoran bersih ${p.year}, termasuk beli emas`}
          </div>
        )}
        {p.kind === "goal" && <div className="muted small">{p.pct}% · saldo {p.goalName ?? "tabungan (sudah dihapus)"}</div>}
        {p.kind === "gold" && <div className="muted small">{p.pct}% · gram yang dibeli sepanjang {p.year}</div>}
      </div>
    </div>
  );
}

// Ringkasan di dashboard: sampai 4 target terdekat.
export default function TargetPanel({ items }) {
  const shown = items.slice(0, 4);
  return (
    <section className="panel flush">
      <div className="panel-head">
        <h2>Target</h2>
        <Link href="/targets">{items.length > shown.length ? `Lihat semua (${items.length})` : "Atur"}</Link>
      </div>
      {shown.map((p) => <TargetItem key={p.id} p={p} />)}
    </section>
  );
}
