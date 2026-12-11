"use client";

import * as React from "react";
import QRCode from "qrcode";

/** QR (as vector, so it prints sharp) linking to the public verification page; drawn inside the certificate SVG. */
export function CertificateQr({ id, x, y, size, color }: { id: string; x: number; y: number; size: number; color: string }) {
  const [src, setSrc] = React.useState<string>();

  React.useEffect(() => {
    void QRCode.toString(`${window.location.origin}/verify/${id}`, { type: "svg", margin: 0 }).then((svg) =>
      setSrc(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`),
    );
  }, [id]);

  if (!src) return null;
  return (
    <g>
      <image href={src} x={x} y={y} width={size} height={size} />
      <text x={x + size / 2} y={y + size + 16} textAnchor="middle" fontSize="11" fill={color}>Scan to verify</text>
    </g>
  );
}
