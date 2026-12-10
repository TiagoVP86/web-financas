"use client"

import { useState, useTransition } from "react"
import { toast } from "sonner"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ChevronDown } from "lucide-react"
import { editarLancamentosEmMassa } from "@/actions/lancamentos"
import { NOTA_MAX, type EdicaoMassaInput, type NotaOp, type Status } from "@/lib/edicao-massa"

const MANTER = "__manter__"

type Opcao = { id: string; nome: string }

interface EdicaoMassaDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  ids: string[]
  categorias: Opcao[]
  contas: Opcao[]
  onSucesso: () => void
}

const selectClass =
  "h-9 w-full appearance-none rounded-lg border border-input bg-background pl-3 pr-8 text-sm focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-1"

/** MANTER → undefined (não alterar); "" → null (limpar); id → id. */
function paraCampo(v: string): string | null | undefined {
  if (v === MANTER) return undefined
  return v === "" ? null : v
}

function Campo({
  id,
  label,
  value,
  onChange,
  children,
}: {
  id: string
  label: string
  value: string
  onChange: (v: string) => void
  children: React.ReactNode
}) {
  return (
    <div className="space-y-1">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={selectClass}>
          {children}
        </select>
        <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      </div>
    </div>
  )
}

export function EdicaoMassaDialog({
  open,
  onOpenChange,
  ids,
  categorias,
  contas,
  onSucesso,
}: EdicaoMassaDialogProps) {
  const [categoria, setCategoria] = useState(MANTER)
  const [conta, setConta] = useState(MANTER)
  const [status, setStatus] = useState(MANTER)
  const [notaAcao, setNotaAcao] = useState<NotaOp["acao"]>("manter")
  const [notaTexto, setNotaTexto] = useState("")
  const [pending, startTransition] = useTransition()

  const resetar = () => {
    setCategoria(MANTER)
    setConta(MANTER)
    setStatus(MANTER)
    setNotaAcao("manter")
    setNotaTexto("")
  }

  const nada =
    categoria === MANTER && conta === MANTER && status === MANTER && notaAcao === "manter"
  const notaInvalida = notaAcao === "substituir" && notaTexto.trim() === ""
  const n = ids.length

  const aplicar = () => {
    const nota: NotaOp =
      notaAcao === "substituir" ? { acao: "substituir", texto: notaTexto } : { acao: notaAcao }
    const input: EdicaoMassaInput = {
      ids,
      categoriaId: paraCampo(categoria),
      contaId: paraCampo(conta),
      status: status === MANTER ? undefined : (status as Status),
      nota,
    }
    startTransition(async () => {
      const res = await editarLancamentosEmMassa(input)
      if ("error" in res) {
        toast.error(res.error)
        return
      }
      toast.success(
        `${res.count} ${res.count === 1 ? "lançamento atualizado" : "lançamentos atualizados"}`
      )
      resetar()
      onOpenChange(false)
      onSucesso()
    })
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        // Não fechar (Esc/backdrop) enquanto aplica: erro do servidor precisa do diálogo aberto.
        if (!o && pending) return
        if (!o) resetar()
        onOpenChange(o)
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            Editar {n} {n === 1 ? "lançamento" : "lançamentos"}
          </DialogTitle>
          <DialogDescription>Só os campos alterados serão aplicados.</DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <Campo id="massa-categoria" label="Categoria" value={categoria} onChange={setCategoria}>
            <option value={MANTER}>Não alterar</option>
            <option value="">Sem categoria</option>
            {categorias.map((c) => (
              <option key={c.id} value={c.id}>{c.nome}</option>
            ))}
          </Campo>

          {contas.length > 0 && (
            <Campo id="massa-conta" label="Conta" value={conta} onChange={setConta}>
              <option value={MANTER}>Não alterar</option>
              <option value="">Sem conta</option>
              {contas.map((c) => (
                <option key={c.id} value={c.id}>{c.nome}</option>
              ))}
            </Campo>
          )}

          <Campo id="massa-status" label="Status" value={status} onChange={setStatus}>
            <option value={MANTER}>Não alterar</option>
            <option value="REALIZADO">Realizado</option>
            <option value="PENDENTE">Pendente</option>
            <option value="PAGO">Pago</option>
            <option value="VENCIDO">Vencido</option>
          </Campo>

          <Campo
            id="massa-nota"
            label="Nota"
            value={notaAcao}
            onChange={(v) => setNotaAcao(v as NotaOp["acao"])}
          >
            <option value="manter">Não alterar</option>
            <option value="substituir">Substituir por…</option>
            <option value="remover">Remover nota</option>
          </Campo>
          {notaAcao === "substituir" && (
            <Input
              aria-label="Texto da nota"
              autoFocus
              maxLength={NOTA_MAX}
              value={notaTexto}
              onChange={(e) => setNotaTexto(e.target.value)}
              placeholder="Ex: Viagem SP"
            />
          )}
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => {
              resetar()
              onOpenChange(false)
            }}
            disabled={pending}
          >
            Cancelar
          </Button>
          <Button onClick={aplicar} disabled={nada || notaInvalida || pending}>
            {pending ? "Aplicando…" : "Aplicar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
