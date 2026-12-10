'use client';
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

/** Indirizzo che il QR del tavolo apre sul telefono del cliente. */
export const tableUrl = (codice) => `${typeof window !== 'undefined' ? window.location.origin : ''}/tavolo/${codice}`;

/** QR code disegnato in SVG (nitido anche in stampa). */
export function Qr({ text, size = 140, label }) {
  const [svg, setSvg] = useState('');
  useEffect(() => {
    let on = true;
    QRCode.toString(text, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#2b1a13', light: '#ffffff' } })
      .then((s) => on && setSvg(s))
      .catch(() => on && setSvg(''));
    return () => {
      on = false;
    };
  }, [text]);
  // l'SVG è generato qui dalla libreria qrcode, non arriva da input esterni
  return <span className="qr" role="img" aria-label={label || `QR code: ${text}`} style={{ width: size, height: size }} dangerouslySetInnerHTML={{ __html: svg }} />;
}
