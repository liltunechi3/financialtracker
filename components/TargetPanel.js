import Link from "next/link";
import { rupiah, gram } from "@/lib/format";

const bar = (pct) => ({ width: `${Math.max(2, Math.min(pct, 100))}%` });

// Progress target tahunan: emas dalam gram (dihitung dari 0 di tahun target) dan total tabungan & investasi.
export default function TargetPanel({ progress: p }) {
  const g = p.gold, s = p.savings;
  return (
    <section className="panel">
      <div className="panel-head"><h2>Target {p.year}</h2><Link href="/goals">Atur</Link></div>
      <div className="targets">
        {g && (
          <div>
            <div className="row-lite"><b>Emas</b><span><b>{gram(g.bought)}</b> <span className="muted">/ {gram(g.target)}</span></span></div>
            <div className="bar"><i style={bar(g.pct)} /></div>
            {g.remaining === 0
              ? <div className="pos small">Target emas tercapai</div>
              : p.monthsLeft === 0
                ? <div className="neg small">Tahun target sudah lewat, kurang {gram(g.remaining)}</div>
                : (
                  <>
                    <div className="muted small">perlu {gram(g.perMonth)} per bulan · {p.monthsLeft} bulan lagi</div>
                    {!p.started
                      ? <div className="muted small">mulai dihitung 1 Januari {p.year}, dari 0 gram</div>
                      : g.behind > 0
                        ? <div className="warn small">tertinggal {gram(g.behind)} dari rencana</div>
                        : <div className="pos small">di jalur</div>}
                  </>
                )}
          </div>
        )}
        {s && (
          <div>
            <div className="row-lite"><b>Tabungan</b><span><b>{rupiah(s.value)}</b> <span className="muted">/ {rupiah(s.target)}</span></span></div>
            <div className="bar"><i style={bar(s.pct)} /></div>
            {s.remaining === 0
              ? <div className="pos small">Target tabungan tercapai</div>
              : p.monthsLeft === 0
                ? <div className="neg small">Tahun target sudah lewat, kurang {rupiah(s.remaining)}</div>
                : <div className="muted small">perlu {rupiah(s.perMonth)} per bulan · {p.monthsLeft} bulan lagi</div>}
            <div className="muted small">
              {s.pct}% · {s.start > 0
                ? `mulai ${rupiah(s.start)}${s.startOn ? ` (${s.startOn})` : ""}, ditambah setoran bersih sesudahnya, termasuk beli emas`
                : `setoran bersih ${p.year}, termasuk beli emas`}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
