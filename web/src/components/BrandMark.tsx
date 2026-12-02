export function BrandMark() {
  return (
    <div className="flex items-center gap-2.5">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 32 32"
        className="h-8 w-8 shrink-0"
        role="img"
        aria-label="AevumGuard Pay brand mark"
      >
        <title>AevumGuard Pay</title>
        <rect
          x="2"
          y="2"
          width="28"
          height="28"
          rx="6"
          fill="var(--ag-surface-recessed)"
          stroke="var(--ag-accent)"
          strokeWidth="1.75"
        />
        <path
          d="M16 6.5L23.5 9.5V15.5C23.5 20.2 20.2 23.8 16 25.5C11.8 23.8 8.5 20.2 8.5 15.5V9.5L16 6.5Z"
          fill="none"
          stroke="var(--ag-accent)"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <path
          d="M12.5 16L14.9 18.4L19.8 13.4"
          fill="none"
          stroke="var(--ag-text-primary)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <div className="leading-tight">
        <div className="text-sm font-semibold tracking-tight text-[var(--ag-text-primary)]">
          AevumGuard Pay
        </div>
        <div className="text-[11px] font-medium tracking-wider uppercase text-[var(--ag-text-muted)]">
          QDay Aevum · Chain 44005
        </div>
      </div>
    </div>
  );
}
