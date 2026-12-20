import React from "react";

interface SoulNestLogoProps {
  className?: string;
  size?: number;
}

/**
 * Official SoulNest botanical leaf mark.
 */
export function SoulNestLogo({ className = "w-9 h-9", size }: SoulNestLogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      width={size}
      height={size}
      className={className}
      aria-hidden="true"
    >
      <rect width="64" height="64" rx="16" fill="#4A6B5D" />
      <path
        d="M46.5 16.5C32.5 16.5 21.5 22.8 18.2 35.4C17.1 39.6 17.5 43.3 18.6 46.2C21.5 47.3 25.2 47.7 29.4 46.6C42 43.3 48.3 32.3 48.3 18.3C48.3 17.3 47.5 16.5 46.5 16.5Z"
        fill="#FAF8F5"
      />
      <path
        d="M17.5 47.5C23.5 41.2 31.2 33.8 40.5 25.5"
        stroke="#4A6B5D"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path
        d="M27.5 37.8C27.2 33.6 28.4 30 30.8 27.6"
        stroke="#4A6B5D"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M28.4 38.4C32.6 38.7 36.2 37.5 38.6 35.1"
        stroke="#4A6B5D"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="48.5" cy="48.5" r="5" fill="#C86D51" stroke="#FAF8F5" strokeWidth="2" />
    </svg>
  );
}
