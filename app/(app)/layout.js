import Link from "next/link";
import Icon from "@/components/Icon";
import { logout } from "@/lib/actions";
import { createClient } from "@/lib/supabase/server";

const links = [
  ["/dashboard", "Dashboard", "home"],
  ["/transactions", "Transaksi", "list"],
  ["/budgets", "Budget", "pie"],
  ["/bills", "Tagihan", "calendar"],
  ["/goals", "Tabungan", "piggy"],
  ["/targets", "Target", "target"],
  ["/loans", "Cicilan", "bank"],
];

export default async function AppLayout({ children }) {
  const { data: { user } } = await createClient().auth.getUser();
  const email = user?.email ?? "";

  return (
    <div className="shell">
      <aside className="side">
        <div className="brand">FinTrack</div>
        <nav className="menu">
          {links.map(([href, label, icon]) => (
            <Link key={href} href={href}><Icon name={icon} />{label}</Link>
          ))}
        </nav>
        <div className="promo">
          <b>Catat cepat</b>
          <p>Biar pengeluaran hari ini tidak lupa.</p>
          <Link href="/transactions" className="promo-btn">+ Transaksi</Link>
        </div>
        <div className="me">
          <span className="avatar">{email.slice(0, 1).toUpperCase()}</span>
          <span className="email">{email}</span>
          <form action={logout}><button className="icon-btn" title="Keluar" aria-label="Keluar"><Icon name="out" /></button></form>
        </div>
      </aside>
      <main className="main">{children}</main>
    </div>
  );
}
