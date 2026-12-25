"use client";

import { useEffect, useState } from "react";

const synth = () => (typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null);

/** Una voz en español del propio equipo; mejor si es de Latinoamérica. */
function spanishVoice(): SpeechSynthesisVoice | null {
  const voices = synth()?.getVoices().filter((v) => /^es\b/i.test(v.lang)) ?? [];
  return voices.find((v) => /^es[-_](?:MX|US|419)/i.test(v.lang)) ?? voices[0] ?? null;
}

/** Leer un texto en voz alta. `available` es false donde no hay voz en español. */
export function useSpeech() {
  const [available, setAvailable] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    const speech = synth();
    if (!speech) return;
    // Algunos navegadores cargan las voces un momento después.
    const check = () => setAvailable(spanishVoice() !== null);
    check();
    speech.addEventListener?.("voiceschanged", check);
    return () => {
      speech.removeEventListener?.("voiceschanged", check);
      speech.cancel();
    };
  }, []);

  const stop = () => {
    synth()?.cancel();
    setSpeaking(false);
  };

  const speak = (text: string) => {
    const speech = synth();
    const voice = spanishVoice();
    if (!speech || !voice) return;
    speech.cancel();
    const line = new SpeechSynthesisUtterance(text);
    line.voice = voice;
    line.lang = voice.lang;
    line.onend = () => setSpeaking(false);
    line.onerror = () => setSpeaking(false);
    setSpeaking(true);
    speech.speak(line);
  };

  return { available, speaking, speak, stop };
}
