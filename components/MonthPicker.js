import Link from "next/link";
import Icon from "@/components/Icon";
import { keyOf, shiftMonth, rangeLabel } from "@/lib/dashboard";

// Navigasi bulan berbasis URL; bekerja tanpa JavaScript di sisi klien.
export default function MonthPicker({ path, month }) {
  const href = (d) => `${path}?month=${keyOf(d)}`;
  const label = month.toLocaleDateString("id-ID", { month: "long", year: "numeric" });
  return (
    <div className="monthpick">
      <div className="seg">
        <Link href={href(shiftMonth(month, -1))} aria-label="Bulan sebelumnya"><Icon name="chevL" size={16} /></Link>
        <form action={path}>
          <input type="month" name="month" defaultValue={keyOf(month)} aria-label={`Bulan: ${label}`} />
          <button className="small">Tampilkan</button>
        </form>
        <Link href={href(shiftMonth(month, 1))} aria-label="Bulan berikutnya"><Icon name="chevR" size={16} /></Link>
      </div>
      <span className="range"><Icon name="calendar" size={16} />{rangeLabel(month)}</span>
    </div>
  );
}
