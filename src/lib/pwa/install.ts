import { create } from "zustand";

/** El aviso del navegador que permite instalar la app. No está en los tipos de TypeScript. */
export interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}

/** El navegador lo ofrece una sola vez, al cargar: se guarda hasta que haga falta. */
export const useInstallPrompt = create<{ event: InstallPromptEvent | null }>(() => ({ event: null }));
