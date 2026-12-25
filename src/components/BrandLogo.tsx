export function BrandLogo({
  width = 40,
  height = 26,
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
      viewBox="0 0 64 42"
      fill="none"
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
        d="M23.2 10.4V22.4Q23.2 25.0 25.8 25.0H26.9"
        stroke="var(--main)"
        strokeWidth="3.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M19.8 14.8H26.6"
        stroke="var(--main)"
        strokeWidth="3.1"
        strokeLinecap="round"
      />
      {/* . */}
      <circle cx="32.2" cy="23.6" r="2.0" fill="var(--main)" />
      {/* c */}
      <path
        d="M44.2 16.4A5.1 5.1 0 1 0 44.2 23.0"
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
      {/* Bottom keyboard row */}
      <path
        d="M10.5 32.0H13.6"
        stroke="var(--main)"
        strokeWidth="3.0"
        strokeLinecap="round"
      />
      <path
        d="M19.2 32.0H28.8"
        stroke="var(--main)"
        strokeWidth="3.0"
        strokeLinecap="round"
      />
      <path
        d="M38.2 32.0H46.8"
        stroke="var(--main)"
        strokeWidth="3.0"
        strokeLinecap="round"
      />
      <circle cx="52.6" cy="32.0" r="1.7" fill="var(--main)" />
    </svg>
  );
}
