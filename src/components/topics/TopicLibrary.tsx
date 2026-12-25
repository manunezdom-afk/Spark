"use client";

import { useState, type ReactNode } from "react";
import { Search } from "lucide-react";

import { plainText } from "@/lib/utils/text";

import { Input } from "@/components/ui/input";

import { TopicCard, type TopicItem } from "./TopicCard";

export interface TopicGroup {
  title: string;
  topics: TopicItem[];
  /** Junto al título. */
  action?: ReactNode;
}

/** Con menos temas se encuentra más rápido mirando. */
const SEARCH_FROM = 8;

/** Tus temas, agrupados por lo que hay que hacer con ellos. */
export function TopicLibrary({ groups }: { groups: TopicGroup[] }) {
  const [text, setText] = useState("");
  const query = plainText(text);
  const total = groups.reduce((sum, g) => sum + g.topics.length, 0);
  const shown = groups
    .map((group) => ({
      ...group,
      topics: group.topics.filter((t) => plainText(`${t.title} ${t.subject ?? ""}`).includes(query)),
    }))
    .filter((group) => group.topics.length > 0);

  return (
    <div className="flex flex-col gap-9">
      {total >= SEARCH_FROM && (
        <div className="relative -mb-2 max-w-md">
          <Search
            className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-tertiary"
            strokeWidth={1.5}
            aria-hidden
          />
          <Input
            type="search"
            aria-label="Buscar entre tus temas"
            placeholder="Busca un tema o una materia"
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="h-12 rounded-full pl-11"
          />
        </div>
      )}
      {shown.map(({ title, topics, action }) => (
        <section key={title}>
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 className="text-[17px] font-semibold tracking-tight text-ink">
              {title} <span className="ml-0.5 font-medium text-ink-tertiary">{topics.length}</span>
            </h2>
            {action}
          </div>
          <ul className="grid gap-3 md:grid-cols-2">
            {topics.map((topic) => (
              <li key={topic.id}>
                <TopicCard topic={topic} />
              </li>
            ))}
          </ul>
        </section>
      ))}
      {!shown.length && (
        <p className="rounded-3xl border border-dashed border-black/[0.12] px-5 py-10 text-center text-[15px] text-ink-secondary">
          No tienes ningún tema con «{text.trim()}».
        </p>
      )}
    </div>
  );
}
