interface BaqFusionMarkProps {
  className?: string;
}

export function BaqFusionMark({ className = 'h-8 w-8' }: BaqFusionMarkProps) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="36" height="36" rx="8" fill="#0F4C5C" />
      <path
        d="M8 22.5C11.5 19 14.5 19 18 21.5C21.5 24 24.5 24 28 20.5"
        stroke="#B2DAE2"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M8 16.5C11.5 13 14.5 13 18 15.5C21.5 18 24.5 18 28 14.5"
        stroke="#FFFFFF"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="25.5" cy="10.5" r="2.2" fill="#7EBFCE" />
    </svg>
  );
}
