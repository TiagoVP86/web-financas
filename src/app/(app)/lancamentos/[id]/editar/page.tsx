import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { notFound, redirect } from "next/navigation"
import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { revalidatePath } from "next/cache"
import Link from "next/link"
import { cn } from "@/lib/utils"
import { notaSchema } from "@/lib/edicao-massa"

export default async function EditarLancamentoPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const session = await auth()
  if (!session?.user?.id) redirect("/login")
  const userId = session.user.id

  const { id } = await params

  const lancamento = await db.lancamento.findFirst({
    where: { id, userId },
    include: { categoria: true },
  })
  if (!lancamento) notFound()

  const [categorias, contas] = await Promise.all([
    db.categoria.findMany({ where: { userId }, orderBy: { nome: "asc" } }),
    db.conta.findMany({ where: { userId }, orderBy: { nome: "asc" }, select: { id: true, nome: true } }),
  ])

  async function atualizar(formData: FormData) {
    "use server"
    const session = await auth()
    if (!session?.user?.id) redirect("/login")
    const uid = session.user.id

    const atual = await db.lancamento.findFirst({ where: { id, userId: uid }, select: { origem: true } })
    if (!atual) return

    const contaId = (formData.get("contaId") as string) || null
    if (contaId) {
      const owned = await db.conta.findFirst({ where: { id: contaId, userId: uid }, select: { id: true } })
      if (!owned) return
    }

    const categoriaId = (formData.get("categoriaId") as string) || null
    if (categoriaId) {
      const owned = await db.categoria.findFirst({ where: { id: categoriaId, userId: uid }, select: { id: true } })
      if (!owned) return
    }

    const nota = notaSchema.safeParse(formData.get("nota") ?? "")
    if (!nota.success) return

    // Descrição de lançamento importado é a identidade dele (entra no fingerprint de dedup).
    const descricao = atual.origem === "EXTRATO" ? undefined : (formData.get("descricao") as string)

    await db.lancamento.updateMany({
      where: { id, userId: uid },
      data: {
        descricao,
        nota:         nota.data,
        valor:        parseFloat(formData.get("valor") as string),
        tipo:         formData.get("tipo") as "RECEITA" | "DESPESA",
        data:         new Date(formData.get("data") as string),
        status:       formData.get("status") as "PENDENTE" | "PAGO" | "VENCIDO" | "REALIZADO",
        codigoBarras: (formData.get("codigoBarras") as string) || null,
        chavePix:     (formData.get("chavePix") as string) || null,
        categoriaId,
        contaId,
      },
    })
    revalidatePath("/lancamentos")
    redirect("/lancamentos")
  }

  return (
    <div className="max-w-lg">
      <Card>
        <CardHeader>
          <CardTitle>Editar Lançamento</CardTitle>
        </CardHeader>
        <CardContent>
          <form action={atualizar} className="space-y-4">
            <div className="space-y-1">
              <Label>Descrição</Label>
              {lancamento.origem === "EXTRATO" ? (
                <>
                  <Input
                    name="descricao"
                    defaultValue={lancamento.descricao}
                    readOnly
                    aria-readonly
                    className="bg-muted text-muted-foreground"
                  />
                  <p className="text-xs text-muted-foreground">
                    Vem do extrato e identifica o lançamento — use a Nota para anotar.
                  </p>
                </>
              ) : (
                <Input name="descricao" defaultValue={lancamento.descricao} required />
              )}
            </div>
            <div className="space-y-1">
              <Label>Nota</Label>
              <Input
                name="nota"
                maxLength={280}
                defaultValue={lancamento.nota ?? ""}
                placeholder="Ex: Almoço com cliente"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Valor (R$)</Label>
                <Input
                  name="valor"
                  type="number"
                  step="0.01"
                  defaultValue={Number(lancamento.valor)}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>Data</Label>
                <Input
                  name="data"
                  type="date"
                  defaultValue={lancamento.data.toISOString().split("T")[0]}
                  required
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Tipo</Label>
                <select
                  name="tipo"
                  defaultValue={lancamento.tipo}
                  className="h-9 w-full appearance-none rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="DESPESA">Despesa</option>
                  <option value="RECEITA">Receita</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label>Status</Label>
                <select
                  name="status"
                  defaultValue={lancamento.status}
                  className="h-9 w-full appearance-none rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="REALIZADO">Realizado</option>
                  <option value="PENDENTE">Pendente</option>
                  <option value="PAGO">Pago</option>
                  <option value="VENCIDO">Vencido</option>
                </select>
              </div>
            </div>
            <div className="space-y-1">
              <Label>Categoria</Label>
              <select
                name="categoriaId"
                defaultValue={lancamento.categoriaId ?? ""}
                className="h-9 w-full appearance-none rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="">Sem categoria</option>
                {categorias.map((c) => (
                  <option key={c.id} value={c.id}>{c.nome}</option>
                ))}
              </select>
            </div>
            {contas.length > 0 && (
              <div className="space-y-1">
                <Label>Conta</Label>
                <select
                  name="contaId"
                  defaultValue={lancamento.contaId ?? ""}
                  className="h-9 w-full appearance-none rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="">Sem conta</option>
                  {contas.map((c) => (
                    <option key={c.id} value={c.id}>{c.nome}</option>
                  ))}
                </select>
              </div>
            )}
            <div className="space-y-1">
              <Label>Código de Barras</Label>
              <Input name="codigoBarras" defaultValue={lancamento.codigoBarras ?? ""} />
            </div>
            <div className="space-y-1">
              <Label>Chave PIX</Label>
              <Input name="chavePix" defaultValue={lancamento.chavePix ?? ""} />
            </div>
            <div className="flex gap-2">
              <Link href="/lancamentos" className={cn(buttonVariants({ variant: "outline" }), "flex-1")}>
                Cancelar
              </Link>
              <Button type="submit" className="flex-1">Salvar</Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
