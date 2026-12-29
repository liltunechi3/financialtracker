"use client";
import Link from "next/link";

// Batas error untuk semua halaman aplikasi: pesan ramah, bukan layar putih "Application error".
export default function AppError({ error, reset }) {
  return (
    <section className="hero" role="alert">
      <span className="k">Ada yang tidak beres</span>
      <b className="v" style={{ fontSize: 28 }}>Halaman gagal dimuat</b>
      <div className="sub">Datamu aman. Periksa isian yang barusan kamu kirim, lalu coba lagi.</div>
      <div className="two" style={{ gap: 10 }}>
        <button type="button" onClick={() => reset()}>Coba lagi</button>
        <Link href="/dashboard" className="sub" style={{ alignSelf: "center" }}>Kembali ke dashboard</Link>
      </div>
      {error?.digest && <div className="sub" style={{ marginTop: 10 }}>Kode: {error.digest}</div>}
    </section>
  );
}
