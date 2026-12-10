import { describe, it, expect } from "vitest"
import { notaSchema, edicaoMassaSchema, montarUpdateMassa, filtroBusca, NOTA_MAX } from "./edicao-massa"

const manter = { acao: "manter" as const }

describe("notaSchema", () => {
  it("apara espaços", () => {
    expect(notaSchema.parse("  oi  ")).toBe("oi")
  })
  it("texto só com espaços vira null", () => {
    expect(notaSchema.parse("   ")).toBeNull()
  })
  it("rejeita acima do limite", () => {
    expect(notaSchema.safeParse("a".repeat(NOTA_MAX + 1)).success).toBe(false)
  })
  it("aceita exatamente o limite", () => {
    expect(notaSchema.parse("a".repeat(NOTA_MAX))).toHaveLength(280)
  })
})

describe("edicaoMassaSchema", () => {
  it("rejeita lista de ids vazia", () => {
    expect(edicaoMassaSchema.safeParse({ ids: [], nota: manter }).success).toBe(false)
  })
  it("rejeita mais de 500 ids", () => {
    const ids = Array.from({ length: 501 }, (_, i) => `id${i}`)
    expect(edicaoMassaSchema.safeParse({ ids, nota: manter }).success).toBe(false)
  })
  it("rejeita nota substituir só com espaços", () => {
    expect(
      edicaoMassaSchema.safeParse({ ids: ["a"], nota: { acao: "substituir", texto: "   " } }).success,
    ).toBe(false)
  })
  it("rejeita nota substituir acima do limite", () => {
    expect(
      edicaoMassaSchema.safeParse({ ids: ["a"], nota: { acao: "substituir", texto: "a".repeat(281) } }).success,
    ).toBe(false)
  })
  it("rejeita status desconhecido", () => {
    expect(edicaoMassaSchema.safeParse({ ids: ["a"], status: "XPTO", nota: manter }).success).toBe(false)
  })
})

describe("montarUpdateMassa", () => {
  it("retorna null quando nada muda", () => {
    expect(montarUpdateMassa({ nota: manter })).toBeNull()
  })
  it("só inclui campos informados", () => {
    expect(montarUpdateMassa({ categoriaId: "c1", nota: manter })).toEqual({ categoriaId: "c1" })
  })
  it("null limpa categoria", () => {
    expect(montarUpdateMassa({ categoriaId: null, nota: manter })).toEqual({ categoriaId: null })
  })
  it("remover nota vira null", () => {
    expect(montarUpdateMassa({ nota: { acao: "remover" } })).toEqual({ nota: null })
  })
  it("substituir nota apara texto", () => {
    expect(montarUpdateMassa({ nota: { acao: "substituir", texto: " Viagem SP " } })).toEqual({ nota: "Viagem SP" })
  })
  it("combina status e conta", () => {
    expect(montarUpdateMassa({ status: "PAGO", contaId: "k1", nota: manter })).toEqual({
      status: "PAGO",
      contaId: "k1",
    })
  })
})

describe("filtroBusca", () => {
  it("vazio não filtra", () => {
    expect(filtroBusca(undefined)).toEqual({})
    expect(filtroBusca("  ")).toEqual({})
  })
  it("busca em descrição OU nota", () => {
    expect(filtroBusca(" uber ")).toEqual({
      OR: [
        { descricao: { contains: "uber", mode: "insensitive" } },
        { nota: { contains: "uber", mode: "insensitive" } },
      ],
    })
  })
})
