import "./globals.css";

export const metadata = {
  title: "FinTrack",
  description: "Catat keuangan, budget, tabungan, dan cicilan",
  // Dipasang di layar utama iPhone: terbuka tanpa bilah Safari, dengan nama dan ikon sendiri.
  appleWebApp: { capable: true, title: "FinTrack", statusBarStyle: "black-translucent" },
  icons: { apple: "/icons/apple-touch-icon.png" },
};
export const viewport = {
  width: "device-width", initialScale: 1, viewportFit: "cover",
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#f6f6f7" }, { media: "(prefers-color-scheme: dark)", color: "#09090a" }],
};

// Pasang tema sebelum halaman digambar supaya tidak berkedip.
const themeScript = `try{var t=localStorage.getItem("theme")||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }) {
  return (
    <html lang="id" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body>{children}</body>
    </html>
  );
}
