export function BrandLogo({
  width = 40,
  height = 25,
  className = "",
}: {
  width?: number;
  height?: number;
  className?: string;
}) {
  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 64 40"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect
        x="3"
        y="3"
        width="58"
        height="34"
        rx="10"
        stroke="var(--main)"
        strokeWidth="4.2"
      />
      {/* t */}
      <path
        d="M16.5 11.5V25.2Q16.5 28.5 19.8 28.5H21.2"
        stroke="var(--main)"
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M12.2 16.8H21.0"
        stroke="var(--main)"
        strokeWidth="4.2"
        strokeLinecap="round"
      />
      {/* = with top dot */}
      <circle cx="35.8" cy="12.5" r="2.3" fill="var(--main)" />
      <path
        d="M27.5 19.6H36.2"
        stroke="var(--main)"
        strokeWidth="4.2"
        strokeLinecap="round"
      />
      <path
        d="M29.2 26.8H36.2"
        stroke="var(--main)"
        strokeWidth="4.2"
        strokeLinecap="round"
      />
      {/* c with macron */}
      <path
        d="M44.5 12.5H51.8"
        stroke="var(--main)"
        strokeWidth="4.2"
        strokeLinecap="round"
      />
      <path
        d="M52.2 19.6A5.4 5.4 0 1 0 52.2 26.4"
        stroke="var(--main)"
        strokeWidth="4.2"
        strokeLinecap="round"
      />
    </svg>
  );
}
