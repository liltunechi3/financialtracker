import Link from "next/link";
import LogoMark from "@/components/LogoMark";
import Icon from "@/components/Icon";
import { SideNav, Dock } from "@/components/Nav";
import ThemeToggle from "@/components/ThemeToggle";
import { logout } from "@/lib/actions";
import { createClient } from "@/lib/supabase/server";

function Logo() {
  return (
    <Link href="/dashboard" className="logo"><i><LogoMark size={18} /></i>FinTrack</Link>
  );
}

export default async function AppLayout({ children }) {
  const { data: { user } } = await createClient().auth.getUser();
  const email = user?.email ?? "";

  return (
    <div className="shell">
      <header className="topbar">
        <Logo />
        <div className="tools">
          <ThemeToggle />
          <form action={logout}><button className="rbtn" title="Keluar" aria-label="Keluar"><Icon name="out" size={20} /></button></form>
        </div>
      </header>

      <aside className="side">
        <Logo />
        <SideNav />
        <div className="me">
          <span className="avatar">{email.slice(0, 1).toUpperCase()}</span>
          <span className="email">{email}</span>
          <ThemeToggle className="icon-btn" />
          <form action={logout}><button className="icon-btn" title="Keluar" aria-label="Keluar"><Icon name="out" /></button></form>
        </div>
      </aside>

      <main className="main">{children}</main>
      <Dock />
    </div>
  );
}
