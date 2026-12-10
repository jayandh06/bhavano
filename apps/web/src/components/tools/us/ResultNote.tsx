import type { ReactNode } from "react";

/** A smaller line under a calculator's headline result. */
export function ResultNote({ children }: { children: ReactNode }) {
  return <span className="block text-[13px] font-normal text-text-soft mt-1">{children}</span>;
}
