import { cn } from "@/lib/utils/cn";
import { GRADE_CLASSES, gradeTone } from "@/lib/utils/grade";

export function GradeChip({
  score,
  label,
  className,
}: {
  score: number;
  label?: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-6 shrink-0 items-center gap-1 rounded-full border px-2.5 text-[12px] font-semibold",
        GRADE_CLASSES[gradeTone(score)],
        className,
      )}
    >
      {label && <span className="font-medium">{label}</span>}
      {Math.round(score)}
    </span>
  );
}
