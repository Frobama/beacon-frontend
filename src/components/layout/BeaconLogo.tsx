import Link from 'next/link';

export function BeaconLogo() {
  return (
    <Link href="/" className="brand" aria-label="Beacon, ir al inicio">
      <span className="brand-mark" aria-hidden="true">
        <svg
          viewBox="0 0 24 24"
          width="18"
          height="18"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="12" r="2.1" fill="currentColor" stroke="none" />
          <path d="M8.4 8.4a5.1 5.1 0 0 0 0 7.2" />
          <path d="M15.6 8.4a5.1 5.1 0 0 1 0 7.2" />
        </svg>
      </span>
      <span className="brand-name">Beacon</span>
    </Link>
  );
}
