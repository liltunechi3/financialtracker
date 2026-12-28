"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon from "@/components/Icon";
import { LINKS, MORE } from "@/lib/nav";

const is = (path, href) => path === href || path.startsWith(`${href}/`);

export function SideNav() {
  const path = usePathname();
  return (
    <nav className="menu" aria-label="Menu utama">
      {LINKS.map(([href, label, icon]) => (
        <Link key={href} href={href} className={is(path, href) ? "on" : ""}><Icon name={icon} size={20} />{label}</Link>
      ))}
    </nav>
  );
}

export function Dock() {
  const path = usePathname();
  const on = (c) => (c ? "on" : "");
  return (
    <nav className="dock" aria-label="Navigasi">
      <Link href="/dashboard" className={on(is(path, "/dashboard"))} aria-label="Dashboard"><Icon name="grid" size={24} /></Link>
      <Link href="/budgets" className={on(is(path, "/budgets"))} aria-label="Budget"><Icon name="pie" size={24} /></Link>
      <Link href="/transactions?type=expense#tambah" className="add" aria-label="Catat transaksi"><Icon name="plus" size={28} /></Link>
      <Link href="/transactions" className={on(is(path, "/transactions"))} aria-label="Transaksi"><Icon name="swap" size={24} /></Link>
      <Link href="/menu" className={on(MORE.some((h) => is(path, h)))} aria-label="Menu"><Icon name="menu" size={24} /></Link>
    </nav>
  );
}
