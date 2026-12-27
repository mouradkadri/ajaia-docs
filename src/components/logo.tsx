/** Folded-corner sheet: the product is the page. */
export function Logo({ withName = true }: { withName?: boolean }) {
  return (
    <span className="flex items-center gap-2">
      <svg viewBox="0 0 24 28" className="h-6 w-5" aria-hidden>
        <path d="M2 1h13l7 7v19H2z" fill="#fff" stroke="#1b2433" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M15 1v7h7" fill="none" stroke="#1b2433" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M6 14h12M6 18h12M6 22h7" stroke="#12715a" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
      {withName && <span className="font-serif text-[17px] font-semibold tracking-tight text-ink">Ajaia Docs</span>}
    </span>
  );
}
