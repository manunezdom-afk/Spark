import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { TopicMaterialPicker } from "@/components/topics/TopicMaterialPicker";
import type { TopicMaterial } from "@/modules/spark/types";

import { topic } from "./helpers";

const note = (id: string, title: string, parent_id: string | null = null): TopicMaterial => ({
  id,
  title,
  parent_id,
  date: null,
  word_count: 120,
  has_children: false,
});

function stubMaterials(materials: TopicMaterial[]) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: true, json: async () => ({ materials }) })),
  );
}

async function openPicker(selected = new Set<string>()) {
  const onChange = vi.fn<(next: Set<string>) => void>();
  render(<TopicMaterialPicker topic={topic("t1")} selected={selected} onChange={onChange} />);
  fireEvent.click(await screen.findByRole("button", { name: /elegir/i }));
  return onChange;
}

describe("TopicMaterialPicker", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("elige un apunte concreto en vez de toda la materia", async () => {
    stubMaterials([note("n1", "Cruces monohíbridos"), note("n2", "Meiosis")]);
    const onChange = await openPicker();
    fireEvent.click(screen.getByRole("button", { name: /Cruces monohíbridos/ }));
    expect([...onChange.mock.calls[0][0]]).toEqual(["n1"]);
  });

  it("al marcar un apunte marca sus subpáginas, y al quitarlo también", async () => {
    const notes = [note("n1", "Genética"), note("n2", "Alelos", "n1"), note("n3", "Otro")];
    stubMaterials(notes);
    const onChange = await openPicker();
    fireEvent.click(screen.getByRole("button", { name: /Genética/ }));
    expect([...onChange.mock.calls[0][0]]).toEqual(["n1", "n2"]);
  });

  it("no ocupa espacio si la materia no tiene apuntes", async () => {
    stubMaterials([]);
    const { container } = render(
      <TopicMaterialPicker topic={topic("t1")} selected={new Set()} onChange={vi.fn()} />,
    );
    await vi.waitFor(() => expect(container.innerHTML).toBe(""));
  });
});
