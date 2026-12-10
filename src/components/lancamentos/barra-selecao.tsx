"use client"

import { Button } from "@/components/ui/button"
import { Pencil, X } from "lucide-react"

interface BarraSelecaoProps {
  count: number
  onEditar: () => void
  onLimpar: () => void
}

export function BarraSelecao({ count, onEditar, onLimpar }: BarraSelecaoProps) {
  if (count === 0) return null

  return (
    <div
      role="region"
      aria-label="Ações para lançamentos selecionados"
      className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 pb-[env(safe-area-inset-bottom)]"
    >
      <div className="flex items-center gap-2 rounded-xl bg-card px-3 py-2 shadow-lg ring-1 ring-foreground/15">
        <span className="whitespace-nowrap px-1 text-sm font-medium tabular-nums" aria-live="polite">
          {count} {count === 1 ? "selecionado" : "selecionados"}
        </span>
        <Button size="sm" onClick={onEditar} className="gap-1.5">
          <Pencil className="h-3.5 w-3.5" />
          Editar
        </Button>
        <Button size="sm" variant="ghost" onClick={onLimpar} className="gap-1.5">
          <X className="h-3.5 w-3.5" />
          Limpar
        </Button>
      </div>
    </div>
  )
}
