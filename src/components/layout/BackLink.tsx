import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronLeft } from "lucide-react";

import { cn } from "@/lib/utils/cn";

/** El enlace de arriba, para volver a la lista de donde se viene. */
export function BackLink({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "hit-area inline-flex items-center gap-1 text-[14px] font-medium text-ink-secondary transition-colors hover:text-ink",
        className,
      )}
    >
      <ChevronLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden />
      {children}
    </Link>
  );
}
