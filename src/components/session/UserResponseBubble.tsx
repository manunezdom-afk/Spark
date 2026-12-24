import { hexToRgba } from "@/lib/utils/color";

import { messageBody, messageTag } from "@/modules/spark/progress";
import { getEngineTheme } from "@/modules/spark/engines/themes";
import type { LearningEngine } from "@/modules/spark/types";

/** Lo que respondió el usuario, alineado a la derecha. */
export function UserResponseBubble({ text, engine }: { text: string; engine: LearningEngine }) {
  const theme = getEngineTheme(engine);
  const tag = messageTag(text);
  return (
    <div className="engine-bubble-rise flex justify-end">
      <div
        className="max-w-[88%] rounded-2xl rounded-tr-md border px-4 py-3 text-[15px] leading-relaxed md:max-w-[75%]"
        style={{
          background: hexToRgba(theme.accent, 0.07),
          borderColor: hexToRgba(theme.accent, 0.2),
        }}
      >
        <p className="mb-1 text-[12px] font-semibold" style={{ color: theme.ink }}>
          Tú{tag ? ` · ${tag}` : ""}
        </p>
        <p className="line-clamp-6 whitespace-pre-wrap text-ink">{messageBody(text)}</p>
      </div>
    </div>
  );
}
