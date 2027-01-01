export default function Lotus({ className, seal = false }: { className?: string; seal?: boolean }) {
  if (seal) {
    return (
      <svg className={className} viewBox="0 0 40 40" fill="none" aria-hidden="true">
        <circle cx="20" cy="20" r="18" fill="var(--brand-seal-fill)" />
        <circle cx="20" cy="20" r="15.4" stroke="currentColor" strokeWidth=".65" />
        <path d="M20 10.8c-4.2 4.5-5.1 8.6 0 12.4 5.1-3.8 4.2-7.9 0-12.4Z" fill="currentColor" />
        <path d="M20 24.7c-6.3-.3-9.6-3.1-10.4-8.8 3 .2 5.4 1.5 7.1 3.5m3.3 5.3c6.3-.3 9.6-3.1 10.4-8.8-3 .2-5.4 1.5-7.1 3.5M13.5 27.3a14.6 14.6 0 0 0 13 0" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="20" cy="30.5" r=".8" fill="currentColor" />
      </svg>
    );
  }

  return <svg className={className} viewBox="0 0 80 48" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" aria-hidden="true">
    <path d="M40 42C23 31 26 15 40 3c14 12 17 28 0 39Zm0 0C23 40 14 31 13 20c12 2 21 9 27 22Zm0 0c17-2 26-11 27-22-12 2-21 9-27 22Zm0 0C23 48 11 42 3 34c14-5 27 0 37 8Zm0 0c17 6 29 0 37-8-14-5-27 0-37 8Z"/>
  </svg>;
}

