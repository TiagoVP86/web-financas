import { z } from "zod"

export const NOTA_MAX = 280

const STATUS = ["PENDENTE", "PAGO", "VENCIDO", "REALIZADO"] as const
export type Status = (typeof STATUS)[number]

/** Nota livre do lançamento: aparada; vazia vira null. */
export const notaSchema = z
  .string()
  .trim()
  .max(NOTA_MAX)
  .transform((s) => (s === "" ? null : s))

const notaOpSchema = z.discriminatedUnion("acao", [
  z.object({ acao: z.literal("manter") }),
  z.object({ acao: z.literal("substituir"), texto: z.string().trim().min(1).max(NOTA_MAX) }),
  z.object({ acao: z.literal("remover") }),
])
export type NotaOp = z.infer<typeof notaOpSchema>

/** `undefined` = não alterar; `null` = limpar. */
export const edicaoMassaSchema = z.object({
  ids: z.array(z.string().min(1)).min(1).max(500),
  categoriaId: z.string().min(1).nullable().optional(),
  contaId: z.string().min(1).nullable().optional(),
  status: z.enum(STATUS).optional(),
  nota: notaOpSchema,
})
export type EdicaoMassaInput = z.input<typeof edicaoMassaSchema>

export interface UpdateMassa {
  categoriaId?: string | null
  contaId?: string | null
  status?: Status
  nota?: string | null
}

export function montarUpdateMassa(input: Omit<EdicaoMassaInput, "ids">): UpdateMassa | null {
  const data: UpdateMassa = {}
  if (input.categoriaId !== undefined) data.categoriaId = input.categoriaId
  if (input.contaId !== undefined) data.contaId = input.contaId
  if (input.status !== undefined) data.status = input.status
  if (input.nota.acao === "remover") data.nota = null
  if (input.nota.acao === "substituir") data.nota = input.nota.texto.trim()
  return Object.keys(data).length > 0 ? data : null
}

/** Filtro Prisma: busca na descrição OU na nota. */
export function filtroBusca(busca: string | undefined | null) {
  const termo = busca?.trim()
  if (!termo) return {}
  return {
    OR: [
      { descricao: { contains: termo, mode: "insensitive" as const } },
      { nota: { contains: termo, mode: "insensitive" as const } },
    ],
  }
}
