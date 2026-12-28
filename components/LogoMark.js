// Lambang FinTrack: tiga batang yang naik. Warna mengikuti teks (currentColor).
export default function LogoMark({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" aria-hidden="true">
      <path d="M5 20v-5M12 20v-9M19 20V5" />
    </svg>
  );
}
