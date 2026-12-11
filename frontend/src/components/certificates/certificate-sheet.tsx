import { certificateNumber } from "@/lib/api/certificates.api";
import { CertificateQr } from "@/components/certificates/certificate-qr";
import type { Certificate } from "@/types/certificate";

const NAVY = "#0b3a75";
const GOLD = "#c8891a";
const SANS = "Manrope, Arial, sans-serif";
const SERIF = "Georgia, 'Times New Roman', serif";
const COMPANY = "Cognisphere Management and Consultancy";

/** Long names and titles are squeezed to the space instead of overflowing. */
const fit = (text: string, size: number, max: number) =>
  text.length * size * 0.65 > max ? { textLength: max, lengthAdjust: "spacingAndGlyphs" as const } : {};

/** Vector copy of the printed certificate (A4 landscape), so it prints sharp. */
export function CertificateSheet({ certificate }: { certificate: Certificate }) {
  const name = certificate.studentName.toUpperCase();
  const title = certificate.courseTitle.toUpperCase();
  const date = new Date(certificate.completedAt).toLocaleDateString("en-GB").replaceAll("/", "-");

  return (
    <svg id="certificate" viewBox="0 0 1120 792" className="w-full bg-white shadow-lg" role="img" aria-label="Certificate">
      <rect width="1120" height="792" fill="#fff" />
      {/* Corner ribbons and frame */}
      <path d="M0 0H190L0 130Z M1120 0V150L930 0Z M0 792V722L90 792Z M1120 792H1030L1120 722Z" fill={NAVY} />
      <path d="M190 0H215L0 148V130Z M930 0H905L1120 170V150Z M0 722V708L108 792H90Z M1030 792H1012L1120 708V722Z" fill={GOLD} />
      <path d="M215 12H905 M108 780H1012" stroke={GOLD} strokeWidth="3" />

      <image href="/brand/cognisphere-mark.png" x="110" y="38" width="92" height="92" />
      <g fontFamily={SANS} fill={NAVY}>
        <text x="216" y="82" fontSize="44" fontWeight="800">Cognisphere</text>
        <text x="218" y="110" fontSize="22">Management and Consultancy</text>
        <text x="218" y="140" fontSize="12" letterSpacing="3" fill="#2b6cb8">LEARN | GROW | BUILD A SAFER TOMORROW</text>
      </g>

      <g textAnchor="middle" fontFamily={SERIF} fontWeight="700">
        <text x="560" y="222" fontSize="76" fill={NAVY}>CERTIFICATE</text>
        <text x="560" y="264" fontSize="34" letterSpacing="5" fill={GOLD}>OF ACHIEVEMENT</text>
        <text x="560" y="307" fontSize="20" letterSpacing="2" fill={NAVY} fontFamily={SANS}>THIS IS TO CERTIFY THAT</text>
        <text x="560" y="380" fontSize="40" fill={NAVY} fontWeight="400" {...fit(name, 40, 800)}>{name}</text>
        <path d="M250 396H870" stroke={GOLD} strokeWidth="2" />
        <text x="560" y="434" fontSize="22" fill={NAVY} fontFamily={SANS}>has successfully completed the</text>
        <path d="M250 452H870L845 482L870 512H250L275 482Z" fill={NAVY} />
        <text x="560" y="492" fontSize="28" fill="#fff" fontFamily={SANS} {...fit(title, 28, 540)}>{title}</text>
        <text x="560" y="546" fontSize="23" letterSpacing="2" fill={NAVY} fontFamily={SANS}>TRAINING PROGRAM</text>
      </g>
      <foreignObject x="260" y="556" width="600" height="52">
        <p style={{ margin: 0, textAlign: "center", color: NAVY, font: `600 15px/1.45 ${SANS}` }}>
          {certificate.text}
        </p>
      </foreignObject>

      <g textAnchor="middle" fill={NAVY} fontFamily={SANS}>
        <text x="560" y="628" fontSize="16" fontFamily={SERIF} fontWeight="700">TRAINING DATE : {date}</text>
        <text x="560" y="690" fontSize="19" fontWeight="700">Certificate Number : {certificateNumber(certificate.serial)}</text>
        <text x="560" y="722" fontSize="13" letterSpacing="3" fill="#2b6cb8">SAFETY | SKILLS | CONFIDENCE</text>
        {[
          { x: 195, role: "Training Coordinator", signature: certificate.coordinatorSignature },
          { x: 925, role: "Managing Director", signature: certificate.directorSignature },
        ].map(({ x, role, signature }) => (
          <g key={role}>
            <image href={signature} x={x - 100} y="604" width="200" height="68" preserveAspectRatio="xMidYMax meet" />
            <path d={`M${x - 130} 674H${x + 130}`} stroke={GOLD} strokeWidth="2" />
            <text x={x} y="697" fontSize="16" fontWeight="700">{role}</text>
            <text x={x} y="715" fontSize="12">{COMPANY}</text>
          </g>
        ))}
        <CertificateQr id={certificate.id} x={95} y={462} size={100} color={NAVY} />
        <text x="560" y="757" fontSize="12">
          Krishna Complex, 60/3, Second Floor, Sastri Road, Trichy - 620017, TamilNadu. Ph: +91-431-4055222 · info@cognispheremc.com · www.cognispheremc.com
        </text>
      </g>

      {/* Seal */}
      <path d="M958 140L935 215L962 202L978 226L995 150Z M1042 140L1065 215L1038 202L1022 226L1005 150Z" fill={NAVY} />
      <circle cx="1000" cy="105" r="66" fill={NAVY} stroke={GOLD} strokeWidth="9" />
      <g textAnchor="middle" fill="#fff" fontFamily={SANS} fontSize="12" fontWeight="700">
        {["SAFETY", "TRAINING", "BUILDS A", "STRONGER", "TOMORROW", "★ ★ ★"].map((line, i) => (
          <text key={line} x="1000" y={73 + i * 15}>{line}</text>
        ))}
      </g>
    </svg>
  );
}
