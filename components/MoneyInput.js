"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { formatNumber, numberToDisplay, caretAfter, countSig, MAX_INT_DIGITS } from "@/lib/numfmt";

// Kolom angka yang langsung diformat saat mengetik: 10.000.000 dan 20.000,30 (titik ribuan, koma desimal).
// Yang tampil ada di kolom bertulisan; yang dikirim ke server ada di kolom tersembunyi berformat baku ("20000.3").
// decimals: 0 = bilangan bulat (rupiah), >0 = jumlah digit desimal. negative: boleh minus.
// maxInt: batas digit sebelum koma, mengikuti kolom database (rupiah 13, gram 7). Bunga tidak dipotong: isian terlalu besar ditegur dengan pesan.
export default function MoneyInput({
  name, decimals = 0, negative = false, maxInt = MAX_INT_DIGITS, defaultValue, placeholder, required = false,
  className, style, "aria-label": ariaLabel,
}) {
  const init = numberToDisplay(defaultValue, decimals, negative, maxInt);
  const [v, setV] = useState(init);
  const ref = useRef(null);
  const caret = useRef(null);

  function onChange(e) {
    const el = e.target;
    let text = el.value;
    const pos = el.selectionStart ?? text.length;
    // Titik yang baru diketik di kolom desimal dianggap koma (titik ribuan dipasang otomatis).
    if (decimals > 0 && e.nativeEvent?.data === "." && pos > 0 && text[pos - 1] === ".") {
      text = text.slice(0, pos - 1) + "," + text.slice(pos);
    }
    const next = formatNumber(text, decimals, negative, maxInt);
    caret.current = caretAfter(next.display, countSig(text.slice(0, pos), decimals));
    setV(next);
  }

  // Kursor tetap di tempatnya setelah titik ribuan ditambah atau dibuang.
  useLayoutEffect(() => {
    const el = ref.current;
    if (el && caret.current !== null && document.activeElement === el) el.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  }, [v.display]);

  // Form dikosongkan setelah disimpan: kolom ikut kosong (atau kembali ke nilai awal).
  useEffect(() => {
    const form = ref.current?.form;
    if (!form) return;
    const reset = () => setV(numberToDisplay(defaultValue, decimals, negative, maxInt));
    form.addEventListener("reset", reset);
    return () => form.removeEventListener("reset", reset);
  }, [defaultValue, decimals, negative, maxInt]);

  return (
    <>
      <input
        ref={ref} type="text" value={v.display} onChange={onChange}
        inputMode={negative ? "text" : decimals > 0 ? "decimal" : "numeric"}
        autoComplete="off" placeholder={placeholder} required={required}
        className={className} style={style} aria-label={ariaLabel}
      />
      {name && <input type="hidden" name={name} value={v.raw} />}
    </>
  );
}
