import type { SeasonId } from "@/lib/types";

export function BrandLogo({
  width = 40,
  height = 26,
  className = "",
  season = "none",
}: {
  width?: number;
  height?: number;
  className?: string;
  season?: SeasonId;
}) {
  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 64 42"
      fill="none"
      overflow="visible"
      aria-hidden="true"
      className={className}
    >
      {/* Rounded keyboard frame */}
      <rect
        x="2.5"
        y="2.5"
        width="59"
        height="37"
        rx="10"
        stroke="var(--main)"
        strokeWidth="3.6"
      />
      {/* { */}
      <path
        d="M15.8 9.2H14.5Q12.2 9.2 12.2 11.6V15.4Q12.2 17.5 10.2 17.8Q12.2 18.1 12.2 20.2V24.0Q12.2 26.4 14.5 26.4H15.8"
        stroke="var(--main)"
        strokeWidth="3.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* t */}
      <path
        d="M22.2 10.4V22.4Q22.2 25.0 24.8 25.0H25.8"
        stroke="var(--main)"
        strokeWidth="3.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M19.0 14.8H25.6"
        stroke="var(--main)"
        strokeWidth="3.1"
        strokeLinecap="round"
      />
      {/* . */}
      <circle cx="30.8" cy="23.6" r="1.9" fill="var(--main)" />
      {/* c */}
      <path
        d="M44.6 16.4A5.1 5.1 0 1 0 44.6 23.0"
        stroke="var(--main)"
        strokeWidth="3.3"
        strokeLinecap="round"
      />
      {/* } */}
      <path
        d="M48.2 9.2H49.5Q51.8 9.2 51.8 11.6V15.4Q51.8 17.5 53.8 17.8Q51.8 18.1 51.8 20.2V24.0Q51.8 26.4 49.5 26.4H48.2"
        stroke="var(--main)"
        strokeWidth="3.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Bottom keyboard row (balanced symmetrically around x=32.0) */}
      <path
        d="M10.4 32.2H14.0"
        stroke="var(--main)"
        strokeWidth="3.0"
        strokeLinecap="round"
      />
      <path
        d="M19.0 32.2H29.4"
        stroke="var(--main)"
        strokeWidth="3.0"
        strokeLinecap="round"
      />
      <path
        d="M34.6 32.2H45.0"
        stroke="var(--main)"
        strokeWidth="3.0"
        strokeLinecap="round"
      />
      <circle cx="51.8" cy="32.2" r="1.8" fill="var(--main)" />

      {/* Seasonal toppers perched cleanly on the corner of {t.c} */}
      {season === "christmas" && (
        <g transform="translate(-4, -9) rotate(-18 14 14)">
          <path
            d="M3 16 C6 5, 16 -2, 27 3 C24 8, 22 12, 23 16 Z"
            fill="#d94848"
          />
          <path
            d="M27 3 C30 5, 31 9, 28 11 C25 11, 24 8, 24 5 Z"
            fill="#c73c3c"
          />
          <circle cx="29.5" cy="11.5" r="3.4" fill="#f4f6f8" />
          <rect x="0.5" y="13.5" width="24.5" height="6" rx="3" fill="#f4f6f8" />
        </g>
      )}
      {season === "halloween" && (
        <g transform="translate(-6, -12) rotate(-18 16 18)">
          <ellipse cx="14" cy="19" rx="14" ry="3.4" fill="#2b1e3e" stroke="#a78bfa" strokeWidth="1.2" />
          <path
            d="M5 18 L12 1 C14 5, 18 4, 21 3 L23 18 Z"
            fill="#2b1e3e"
            stroke="#a78bfa"
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
          <path d="M6.4 14.2 Q14 16.4 21.6 14.2 L22.2 17.1 Q14 19.1 5.8 17.1 Z" fill="#ff8c24" />
        </g>
      )}
      {season === "new-year" && (
        <g transform="translate(-3, -11) rotate(-20 12 14)">
          <path d="M2 19 L11 1 L20 19 Z" fill="#f2cf7e" />
          <path d="M5.5 12 L16.5 12 L15 9 L7 9 Z" fill="#1a1b26" />
          <path d="M3.4 16.2 L18.6 16.2 L17.6 14 L4.4 14 Z" fill="#1a1b26" />
          <path d="M11 -4 L12.3 -0.5 L15.8 0.8 L12.3 2.1 L11 5.6 L9.7 2.1 L6.2 0.8 L9.7 -0.5 Z" fill="#fff3cc" />
        </g>
      )}
      {season === "summer" && (
        <g transform="translate(59, 1)">
          <circle cx="0" cy="0" r="6.2" fill="#ffd166" />
          <g stroke="#ff9e5e" strokeWidth="2.1" strokeLinecap="round">
            <line x1="0" y1="-10.5" x2="0" y2="-8.2" />
            <line x1="0" y1="8.2" x2="0" y2="10.5" />
            <line x1="-10.5" y1="0" x2="-8.2" y2="0" />
            <line x1="8.2" y1="0" x2="10.5" y2="0" />
            <line x1="-7.4" y1="-7.4" x2="-5.8" y2="-5.8" />
            <line x1="7.4" y1="-7.4" x2="5.8" y2="-5.8" />
          </g>
        </g>
      )}
      {season === "spring" && (
        <g transform="translate(58, 2)">
          {[0, 72, 144, 216, 288].map((deg) => (
            <ellipse
              key={deg}
              cx="0"
              cy="-5.6"
              rx="3.3"
              ry="4.8"
              fill="#f4a7b9"
              transform={`rotate(${deg})`}
            />
          ))}
          <circle cx="0" cy="0" r="2.6" fill="#fde68a" />
        </g>
      )}
      {season === "valentines" && (
        <g transform="translate(54, -4)">
          <path
            d="M4 9 C4 9 -3 4.2 -3 -0.2 C-3 -2.6 -1.2 -4 0.8 -4 C2.3 -4 3.4 -3.1 4 -1.9 C4.6 -3.1 5.7 -4 7.2 -4 C9.2 -4 11 -2.6 11 -0.2 C11 4.2 4 9 4 9 Z"
            fill="#fb7185"
            transform="rotate(10 4 2)"
          />
          <path
            d="M12.5 2 C12.5 2 8.5 -0.8 8.5 -3.2 C8.5 -4.6 9.6 -5.5 10.8 -5.5 C11.6 -5.5 12.2 -5 12.5 -4.3 C12.8 -5 13.4 -5.5 14.2 -5.5 C15.4 -5.5 16.5 -4.6 16.5 -3.2 C16.5 -0.8 12.5 2 12.5 2 Z"
            fill="#f9a8d4"
            transform="rotate(-14 12.5 -2)"
          />
        </g>
      )}
    </svg>
  );
}
