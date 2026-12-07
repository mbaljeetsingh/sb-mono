import type { ReactNode } from 'react';

/** The small uppercase heading over a form or hub section. */
export function SectionLabel({
  id,
  children,
}: {
  id?: string;
  children: ReactNode;
}) {
  return (
    <div
      id={id}
      className="mb-2.5 text-[11px] font-semibold tracking-[0.06em] text-fg-subtle uppercase"
    >
      {children}
    </div>
  );
}
