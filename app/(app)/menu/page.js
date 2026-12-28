import Link from "next/link";
import Icon from "@/components/Icon";
import ThemeToggle from "@/components/ThemeToggle";
import { LINKS } from "@/lib/nav";
import { logout } from "@/lib/actions";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function Menu() {
  const { data: { user } } = await createClient().auth.getUser();
  const email = user?.email ?? "";
  return (
    <>
      <header className="pagehead"><div><h1>Menu</h1><p>Semua fitur FinTrack.</p></div></header>

      <section className="panel flush">
        {LINKS.map(([href, label, icon, desc]) => (
          <Link key={href} href={href} className="li">
            <span className="ico"><Icon name={icon} size={20} /></span>
            <div className="mid"><div className="t">{label}</div><div className="s">{desc}</div></div>
            <span className="chev"><Icon name="chevR" size={18} /></span>
          </Link>
        ))}
      </section>

      <section className="panel flush">
        <div className="li">
          <span className="avatar">{email.slice(0, 1).toUpperCase()}</span>
          <div className="mid"><div className="t">Akun</div><div className="s">{email}</div></div>
          <ThemeToggle />
        </div>
        <form action={logout} className="li">
          <span className="ico"><Icon name="out" size={20} /></span>
          <div className="mid"><div className="t">Keluar</div></div>
          <button className="ghost small">Keluar</button>
        </form>
      </section>
    </>
  );
}
