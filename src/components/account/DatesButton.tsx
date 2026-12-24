"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { toast } from "sonner";

import { errorMessage, sendJson } from "@/lib/utils/request";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import type { ActiveProject } from "@/modules/spark/types";

import { DateFields, EMPTY_DATE } from "./DateFields";

/** Abre las pruebas y entregas que se acercan. Hoy arma el plan según la más próxima. */
export function DatesButton({
  dates,
  className,
  children,
}: {
  dates: ActiveProject[];
  className?: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<ActiveProject[]>([]);
  const [busy, setBusy] = useState(false);

  const change = (next: boolean) => {
    if (busy) return;
    if (next) setRows(dates.length ? dates : [EMPTY_DATE]);
    setOpen(next);
  };

  const save = async () => {
    setBusy(true);
    try {
      await sendJson("PUT", "/api/user-context", { active_projects: rows });
      setOpen(false);
      router.refresh();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button type="button" className={className} onClick={() => change(true)}>
        {children}
      </button>
      <Dialog open={open} onOpenChange={change}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Pruebas y entregas</DialogTitle>
            <DialogDescription>
              Cuando falte una semana, Hoy te propondrá simulacros y Nova irá a lo que más pesa. Las
              que tengas en Focus llegan solas.
            </DialogDescription>
          </DialogHeader>
          <form
            className="flex flex-col gap-5"
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
          >
            <div className="flex flex-col gap-4 sm:gap-2.5">
              {rows.map((row, i) => (
                <DateFields
                  key={i}
                  value={row}
                  onChange={(value) => setRows(rows.map((r, j) => (j === i ? value : r)))}
                  onRemove={() => setRows(rows.filter((_, j) => j !== i))}
                />
              ))}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="self-start"
                onClick={() => setRows([...rows, EMPTY_DATE])}
              >
                <Plus className="h-4 w-4" strokeWidth={1.5} />
                Agregar {rows.length ? "otra" : "una fecha"}
              </Button>
            </div>
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => change(false)} disabled={busy}>
                Cancelar
              </Button>
              <Button type="submit" variant="spark" disabled={busy}>
                {busy ? "Guardando…" : "Guardar"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
