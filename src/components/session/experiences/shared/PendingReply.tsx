import { stripJsonBlock } from "@/lib/streaming/sse";
import { hexToRgba } from "@/lib/utils/color";

import { RichText } from "@/components/ui/rich-text";

import { getEngineTheme } from "@/modules/spark/engines/themes";
import type { LearningEngine } from "@/modules/spark/types";

import { UserResponseBubble } from "../../UserResponseBubble";
import { ChallengeCard } from "./ChallengeCard";

/** Lo que se ve entre que el usuario responde y Nova termina de contestar. */
export function PendingReply({
  engine,
  answer,
  streamingText,
  label,
}: {
  engine: LearningEngine;
  answer: string | null;
  streamingText: string;
  /** Qué está haciendo Nova, si no es lo habitual del método. */
  label?: string;
}) {
  const theme = getEngineTheme(engine);
  const text = stripJsonBlock(streamingText);
  return (
    <div className="flex flex-col gap-5">
      {answer && <UserResponseBubble text={answer} engine={engine} />}
      <div aria-live="polite">
        <ChallengeCard engine={engine} label={label ?? `Nova ${theme.streamingLabel}…`} busy>
          {text && <RichText text={text} className="mb-5 text-[15px] text-ink-secondary" />}
          <div aria-hidden className="flex animate-pulse flex-col gap-3">
            {["92%", "78%", "46%"].map((width) => (
              <span
                key={width}
                className="h-4 rounded-full"
                style={{ width, background: hexToRgba(theme.accent, 0.12) }}
              />
            ))}
          </div>
        </ChallengeCard>
      </div>
    </div>
  );
}
