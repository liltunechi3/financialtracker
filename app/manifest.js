// Manifest PWA: FinTrack bisa dipasang di layar utama dan terbuka seperti aplikasi.
export default function manifest() {
  return {
    name: "FinTrack",
    short_name: "FinTrack",
    description: "Catat keuangan, budget, tabungan, dan cicilan",
    lang: "id",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#09090a",
    theme_color: "#09090a",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    // Pintasan saat ikon ditekan lama (Android): langsung ke form catat transaksi dan halaman yang sering dibuka.
    shortcuts: [
      { name: "Catat transaksi", short_name: "Catat", url: "/transactions#tambah", icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }] },
      { name: "Budget", url: "/budgets", icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }] },
      { name: "Tabungan", url: "/goals", icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }] },
    ],
  };
}
