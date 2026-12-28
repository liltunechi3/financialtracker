import "./globals.css";

export const metadata = { title: "FinTrack", description: "Catat keuangan, budget, tabungan, dan cicilan" };
export const viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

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
