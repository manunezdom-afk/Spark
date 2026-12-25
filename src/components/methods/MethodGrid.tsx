import { cn } from "@/lib/utils/cn";

import { METHOD_ENGINES } from "@/modules/spark/engines/catalog";

import { MethodQuickCard } from "./MethodQuickCard";

/** Todos los métodos. El último va a lo ancho: es el que no necesita a Nova. */
export function MethodGrid({ preview = false, className }: { preview?: boolean; className?: string }) {
  return (
    <div className={cn("grid grid-cols-2 gap-3 md:grid-cols-3", className)}>
      {METHOD_ENGINES.map((engine, i) => (
        <MethodQuickCard
          key={engine}
          engine={engine}
          index={i}
          preview={preview}
          wide={i === METHOD_ENGINES.length - 1}
        />
      ))}
    </div>
  );
}
