import { COLOR_SWATCHES } from "@/lib/types";

/**
 * Product picture. If the admin set an image URL (https only) it is shown; otherwise a clean
 * drawing of the phone (back + front) in the product's colour, so the catalog never shows
 * broken images and needs no third-party photos.
 */
export function PhoneVisual({
  color,
  imageUrl,
  label,
  className = "h-48",
}: {
  color: string;
  imageUrl?: string | null;
  label: string;
  className?: string;
}) {
  if (imageUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- admin-provided URL, optimizer disabled
      <img src={imageUrl} alt={label} className={`${className} w-full object-contain`} loading="lazy" />
    );
  }
  const body = COLOR_SWATCHES[color] ?? "#64748b";
  // Gradient ids are global in the page: derive the id from the colour so each colour gets its
  // own gradient (several phones of different colours are drawn on the same page).
  const gradientId = `screen-${color.replace(/[^A-Za-z]/g, "") || "default"}`;
  return (
    <svg viewBox="0 0 160 200" className={`${className} w-full`} role="img" aria-label={label}>
      {/* back of the phone */}
      <rect x="22" y="16" width="70" height="140" rx="14" fill={body} stroke="rgba(0,0,0,.25)" />
      <rect x="30" y="24" width="30" height="34" rx="8" fill="rgba(0,0,0,.28)" />
      <circle cx="39" cy="34" r="6" fill="#0f172a" stroke="rgba(255,255,255,.35)" />
      <circle cx="51" cy="34" r="6" fill="#0f172a" stroke="rgba(255,255,255,.35)" />
      <circle cx="39" cy="48" r="6" fill="#0f172a" stroke="rgba(255,255,255,.35)" />
      {/* front of the phone */}
      <rect x="68" y="40" width="70" height="140" rx="14" fill="#0f172a" stroke={body} strokeWidth="3" />
      <rect x="74" y="48" width="58" height="124" rx="9" fill={`url(#${gradientId})`} />
      <rect x="95" y="52" width="16" height="5" rx="2.5" fill="#0f172a" />
      <defs>
        <linearGradient id={gradientId}x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={body} stopOpacity="0.9" />
          <stop offset="100%" stopColor="#1e293b" />
        </linearGradient>
      </defs>
    </svg>
  );
}
