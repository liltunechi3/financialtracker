"use client";

import Icon from "@/components/Icon";

// Tema disimpan di localStorage; skrip kecil di app/layout.js memasangnya sebelum halaman tampil.
export default function ThemeToggle({ className = "rbtn" }) {
  function toggle() {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("theme", next); } catch {}
  }
  return (
    <button type="button" className={`${className} theme`} onClick={toggle} aria-label="Ganti tema terang atau gelap">
      <span className="moon"><Icon name="moon" size={20} /></span>
      <span className="sun"><Icon name="sun" size={20} /></span>
    </button>
  );
}
