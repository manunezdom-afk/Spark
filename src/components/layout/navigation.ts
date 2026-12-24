import {
  Activity,
  BookMarked,
  ClipboardList,
  Home,
  Layers,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  Icon: LucideIcon;
  /** Primer tramo de las rutas que pertenecen a esta sección. */
  sections: readonly string[];
}

const TODAY: NavItem = { href: "/dashboard", label: "Hoy", Icon: Home, sections: ["dashboard"] };
const TOPICS: NavItem = { href: "/topics", label: "Temas", Icon: BookMarked, sections: ["topics"] };
const REVIEW: NavItem = {
  href: "/flashcards/review",
  label: "Repaso",
  Icon: Layers,
  sections: ["flashcards"],
};
const TESTS: NavItem = {
  href: "/tests/new",
  label: "Pruebas",
  Icon: ClipboardList,
  sections: ["tests"],
};
const PROGRESS: NavItem = {
  href: "/mastery",
  label: "Progreso",
  Icon: Activity,
  sections: ["mastery", "errors", "sessions"],
};

/** Entrenar es la acción principal: no es una sección más, tiene botón propio. */
export const TRAIN_HREF = "/sessions/new";

export const SIDEBAR_NAV = [TODAY, TOPICS, REVIEW, TESTS, PROGRESS];
export const MOBILE_NAV_LEFT = [TODAY, TOPICS];
export const MOBILE_NAV_RIGHT = [REVIEW, PROGRESS];

/** Sesión o prueba en curso: en el teléfono se muestran sin menús. */
export function isFocusedRoute(pathname: string): boolean {
  return (
    (/^\/sessions\/[^/]+$/.test(pathname) && pathname !== TRAIN_HREF) ||
    /^\/tests\/[^/]+\/take$/.test(pathname)
  );
}

export function isActiveSection(item: NavItem, pathname: string): boolean {
  if (pathname === TRAIN_HREF || isFocusedRoute(pathname)) return false;
  return item.sections.includes(pathname.split("/")[1] ?? "");
}
