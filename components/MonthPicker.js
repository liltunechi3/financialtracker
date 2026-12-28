import Link from "next/link";
import Icon from "@/components/Icon";
import { keyOf, shiftMonth, rangeLabel } from "@/lib/dashboard";

// Navigasi bulan berbasis URL; bekerja tanpa JavaScript di sisi klien.
// Ketuk nama bulan untuk lompat langsung ke bulan lain.
export default function MonthPicker({ path, month }) {
  const href = (d) => `${path}?month=${keyOf(d)}`;
  const label = month.toLocaleDateString("id-ID", { month: "long", year: "numeric" });
  return (
    <div className="monthbar">
      <Link href={href(shiftMonth(month, -1))} aria-label="Bulan sebelumnya"><Icon name="chevL" size={20} /></Link>
      <details className="mpick">
        <summary><b>{label}</b><span>{rangeLabel(month)}</span></summary>
        <form action={path}>
          <input type="month" name="month" defaultValue={keyOf(month)} aria-label="Pilih bulan" />
          <button className="small">Buka</button>
        </form>
      </details>
      <Link href={href(shiftMonth(month, 1))} aria-label="Bulan berikutnya"><Icon name="chevR" size={20} /></Link>
    </div>
  );
}
