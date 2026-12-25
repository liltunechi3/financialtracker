import { rupiah } from "@/lib/format";
import { keyOf } from "@/lib/dashboard";
import { payBill, unpayBill, deleteBill } from "@/lib/actions";

function when(r) {
  if (r.status === "paid") return { cls: "pos small", text: `Lunas · dibayar ${r.paidOn}` };
  if (r.status === "late") return { cls: "neg small", text: `terlambat ${-r.days} hari (${r.dueDate})` };
  if (r.days === 0) return { cls: "warn small", text: "jatuh tempo hari ini" };
  return { cls: r.status === "soon" ? "warn small" : "muted small", text: `${r.days} hari lagi (${r.dueDate})` };
}

// Daftar tagihan rutin untuk satu bulan; dipakai di dashboard (ringkas) dan halaman Tagihan (manage).
export default function BillsList({ rows, month, manage = false, canPay = true }) {
  const monthValue = `${keyOf(month)}-01`;
  return (
    <div className="bills">
      {rows.map((r) => {
        const w = when(r);
        return (
          <div key={r.id} className={`bill ${r.status}`}>
            <div className="grow">
              <div><b>{r.name}</b> <span className="muted small">· {r.category} · tgl {r.dueDay}</span></div>
              <div className={w.cls}>{w.text}</div>
            </div>
            <b>{rupiah(r.amount)}</b>
            {canPay && (r.status === "paid" ? (
              <form action={unpayBill}>
                <input type="hidden" name="id" value={r.id} /><input type="hidden" name="month" value={monthValue} />
                <button className="ghost small">Batal</button>
              </form>
            ) : (
              <form action={payBill}>
                <input type="hidden" name="id" value={r.id} /><input type="hidden" name="month" value={monthValue} />
                <button className="small">Bayar</button>
              </form>
            ))}
            {manage && (
              <form action={deleteBill}><input type="hidden" name="id" value={r.id} /><button className="ghost small">Hapus</button></form>
            )}
          </div>
        );
      })}
    </div>
  );
}
