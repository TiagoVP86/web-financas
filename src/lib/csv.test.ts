import { describe, it, expect } from "vitest"
import { csvCelula } from "./csv"

describe("csvCelula", () => {
  it("envolve em aspas e escapa aspas internas", () => {
    expect(csvCelula('Loja "X"')).toBe('"Loja ""X"""')
  })
  it("vazio/null vira célula vazia", () => {
    expect(csvCelula(null)).toBe("")
    expect(csvCelula("")).toBe("")
  })
  it.each(["=HYPERLINK(\"x\")", "+1", "-2", "@SUM(A1)", "\tx", "\rx"])(
    "neutraliza fórmula iniciada por %j",
    (v) => {
      expect(csvCelula(v).startsWith(`"'`)).toBe(true)
    },
  )
  it("texto comum não ganha prefixo", () => {
    expect(csvCelula("Mercado")).toBe('"Mercado"')
  })
})
