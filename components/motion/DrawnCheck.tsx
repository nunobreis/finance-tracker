/** A tick that draws itself. */
export function DrawnCheck({ size = 13 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path className="check-draw" pathLength={1} d="M4 12.5l5.5 5.5L20 6.5" />
    </svg>
  )
}
