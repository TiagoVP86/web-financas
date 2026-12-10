/** Célula CSV de texto: aspas escapadas e neutralização de fórmula (CSV injection). */
export function csvCelula(valor: string | null | undefined): string {
  if (!valor) return ""
  const seguro = /^[=+\-@\t\r]/.test(valor) ? `'${valor}` : valor
  return `"${seguro.replace(/"/g, '""')}"`
}
