import Icon from "@/components/Icon";
import { rupiah, iconOf } from "@/lib/format";
import { keyOf } from "@/lib/dashboard";
import { payBill, unpayBill, deleteBill } from "@/lib/actions";

function when(r) {
  if (r.status === "paid") return { cls: "pos", text: `Lunas · dibayar ${r.paidOn}` };
  if (r.status === "late") return { cls: "neg", text: `terlambat ${-r.days} hari (${r.dueDate})` };
  if (r.days === 0) return { cls: "warn", text: "jatuh tempo hari ini" };
  return { cls: r.status === "soon" ? "warn" : "", text: `${r.days} hari lagi (${r.dueDate})` };
}

// Daftar tagihan rutin untuk satu bulan; dipakai di dashboard (ringkas) dan halaman Tagihan (manage).
export default function BillsList({ rows, month, manage = false, canPay = true }) {
  const monthValue = `${keyOf(month)}-01`;
  return (
    <>
      {rows.map((r) => {
        const w = when(r);
        return (
          <div key={r.id} className={`li ${r.status}`}>
            <span className="ico"><Icon name={iconOf(r.category)} size={20} /></span>
            <div className="mid">
              <div className="t">{r.name}</div>
              <div className={`s ${w.cls}`}>tgl {r.dueDay} · {w.text}</div>
            </div>
            <div className="end">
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
            </div>
            {manage && (
              <form action={deleteBill}><input type="hidden" name="id" value={r.id} /><button className="tbtn" aria-label={`Hapus ${r.name}`}><Icon name="trash" size={18} /></button></form>
            )}
          </div>
        );
      })}
    </>
  );
}
