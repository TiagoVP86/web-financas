# Nota + Edição em Massa de Lançamentos — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Adicionar campo `nota` livre ao lançamento (exibido ao lado da descrição, buscável) e edição em massa (categoria/conta/status/nota) via seleção na lista.

**Architecture:** Lógica pura (zod + montagem do payload + filtro de busca) em `src/lib/edicao-massa.ts`, testada com vitest. Server action nova em `src/actions/lancamentos.ts` usa `updateMany` filtrado por `userId`. UI: `LancamentosTable` passa a guardar seleção; barra fixa + diálogo em componentes novos.

**Tech Stack:** Next.js 16 (App Router, server actions — ler `node_modules/next/dist/docs/` antes de mexer em APIs Next), Prisma + Neon, zod, base-ui (`@/components/ui/dialog`), sonner, vitest.

**Spec:** `docs/superpowers/specs/2026-12-09-nota-edicao-em-massa-design.md`

## Global Constraints

- Nome do campo: **Nota** (coluna `nota`), texto opcional, máx. **280** chars, `trim`; vazio → `null`.
- `nota` **não** entra no fingerprint.
- Descrição travada na edição só quando `origem = EXTRATO`; travar também no servidor.
- Schema via `npx prisma db push` — **nunca** `migrate dev`/`migrate reset` (projeto tem drift).
- Toda escrita filtra por `userId`; `categoriaId`/`contaId` recebidos precisam pertencer ao usuário.
- Dropdown/barra flutuante usa `position: fixed` (layout raiz tem `overflow-hidden`).
- Copy pt-BR: "Nota", placeholder busca "Buscar descrição ou nota…", toast "`N` lançamento(s) atualizado(s)".
- Não-objetivos: excluir em massa; editar data/valor/tipo em massa; filtro dedicado de Nota.

## Review Focus

1. Ids de outro usuário na lista de seleção → ignorados (`where` inclui `userId`; count reflete só os do usuário). Revisão de código: Task 2 Step 1.
2. Nota "substituir" só com espaços → rejeitada com erro, nada gravado. Teste: Task 1 Step 2.
3. Categoria/conta de outro usuário no diálogo (tamper) → erro "Categoria inválida"/"Conta inválida". Revisão de código: Task 2 Step 1 (action não tem teste unitário — depende de DB).
4. Selecionados que somem da lista ao trocar filtro/mês → seleção zerada, barra some. Verificação manual: Task 6.
5. POST forjado no editar de lançamento EXTRATO com `descricao` alterada → descrição mantida. Verificação: Task 3.

---

### Task 1: Coluna `nota` + lógica pura de edição em massa e busca

**Files:**
- Modify: `prisma/schema.prisma` (model `Lancamento`, após `fingerprint`)
- Create: `src/lib/edicao-massa.ts`
- Test: `src/lib/edicao-massa.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export const NOTA_MAX = 280
  export const notaSchema: z.ZodType<string | null>   // trim; "" -> null; max 280
  export type NotaOp = { acao: "manter" } | { acao: "substituir"; texto: string } | { acao: "remover" }
  export const edicaoMassaSchema: z.ZodObject<...>   // { ids: string[1..500], categoriaId?: string|null, contaId?: string|null, status?: Status, nota: NotaOp }
  export type EdicaoMassaInput = z.infer<typeof edicaoMassaSchema>
  export function montarUpdateMassa(input: Omit<EdicaoMassaInput, "ids">):
    { categoriaId?: string | null; contaId?: string | null; status?: Status; nota?: string | null } | null  // null = nada a alterar
  export function filtroBusca(busca: string | undefined | null):
    { OR: [{ descricao: {contains,mode} }, { nota: {contains,mode} }] } | {}
  ```
  Semântica: campo `undefined` = não alterar; `null` = limpar (Sem categoria / Sem conta). `substituir.texto` passa por trim, min 1, max 280.

- [ ] **Step 1: Add `nota String?` ao model `Lancamento`; rodar `npx prisma db push` e `npx prisma generate`.** Expected: "Your database is now in sync". Se pedir reset/perda de dados → PARAR e perguntar.

- [ ] **Step 2: Write failing tests** em `src/lib/edicao-massa.test.ts`:
  - `notaSchema`: `"  oi  "` → `"oi"`; `"   "` → `null`; 281 chars → falha.
  - `edicaoMassaSchema`: `ids: []` falha; 501 ids falha; `nota: {acao:"substituir", texto:"   "}` falha; `texto` com 281 chars falha.
  - `montarUpdateMassa`: só `{nota:{acao:"manter"}}` → `null`; `{categoriaId:"c1", nota:{acao:"manter"}}` → `{categoriaId:"c1"}`; `{categoriaId:null, ...manter}` → `{categoriaId:null}`; `{nota:{acao:"remover"}}` → `{nota:null}`; `{nota:{acao:"substituir",texto:" Viagem SP "}}` → `{nota:"Viagem SP"}`; `{status:"PAGO", contaId:"k1", nota:manter}` → `{status:"PAGO", contaId:"k1"}`.
  - `filtroBusca`: `undefined`/`"  "` → `{}`; `" uber "` → `{OR:[{descricao:{contains:"uber",mode:"insensitive"}},{nota:{contains:"uber",mode:"insensitive"}}]}`.

- [ ] **Step 3: Run** `npx vitest run src/lib/edicao-massa.test.ts` → FAIL (módulo inexistente).

- [ ] **Step 4: Implement `src/lib/edicao-massa.ts`** conforme Interfaces (sem imports de Prisma client/runtime — só zod, pra rodar em ambiente node do vitest sem DB).

- [ ] **Step 5: Run** mesmo comando → PASS.

- [ ] **Step 6: Commit** `feat: add nota column and bulk-edit helpers`

---

### Task 2: Server actions — `editarLancamentosEmMassa` + nota na criação

**Files:**
- Modify: `src/actions/lancamentos.ts`
- Modify: `src/components/lancamentos/manual-form-tab.tsx` (campo Nota, após Descrição)

**Interfaces:**
- Consumes: `edicaoMassaSchema`, `montarUpdateMassa`, `notaSchema` (Task 1).
- Produces:
  ```ts
  export async function editarLancamentosEmMassa(input: EdicaoMassaInput):
    Promise<{ ok: true; count: number } | { error: string }>
  ```

- [ ] **Step 1: Implement `editarLancamentosEmMassa`:** `getUserId()` → `edicaoMassaSchema.safeParse` (falha → `{error:"Dados inválidos"}`) → `montarUpdateMassa` (null → `{error:"Nada para alterar"}`) → se `categoriaId` string, `db.categoria.findFirst({id,userId})` senão `{error:"Categoria inválida"}`; idem conta → `{error:"Conta inválida"}` → `db.lancamento.updateMany({ where:{ id:{in:ids}, userId }, data })` → `revalidatePath` de `/lancamentos`, `/dashboard`, `/contas`, `/relatorios`, `/orcamento` → `{ok:true, count}`.

- [ ] **Step 2: `criarLancamento` aceita `nota`:** adicionar `nota` ao `lancamentoSchema` reusando `notaSchema.optional()`; `formData.get("nota") || undefined`; gravar `nota: parsed.data.nota ?? null`. Fingerprint inalterado.

- [ ] **Step 3: `manual-form-tab.tsx`:** `<Label>Nota (opcional)</Label>` + `<Input name="nota" maxLength={280} placeholder="Ex: Mercado do mês" />`.

- [ ] **Step 4: Verify** `npx tsc --noEmit` → sem erros; `npm run lint` → sem erros novos.

- [ ] **Step 5: Commit** `feat: bulk edit server action; nota on manual create`

---

### Task 3: Página editar — campo Nota + trava da descrição (EXTRATO)

**Files:**
- Modify: `src/app/(app)/lancamentos/[id]/editar/page.tsx`

**Interfaces:**
- Consumes: `notaSchema` (Task 1).

- [ ] **Step 1: Form:** se `lancamento.origem === "EXTRATO"`, `<Input name="descricao" readOnly aria-readonly className="bg-muted">` + texto `text-xs text-muted-foreground` "Vem do extrato e identifica o lançamento — use a Nota para anotar." Senão, input editável como hoje. Adicionar, logo após Descrição, `<Label>Nota</Label>` + `<Input name="nota" maxLength={280} defaultValue={lancamento.nota ?? ""} />`.

- [ ] **Step 2: Action `atualizar`:** buscar `origem` do registro (`findFirst({where:{id,userId:uid}, select:{origem:true}})`, ausente → return). Montar `data` sem `descricao` quando `EXTRATO`. `nota: notaSchema.parse(formData.get("nota") ?? "")` (falha → return). Aproveitar e validar posse de `categoriaId` como já é feito com `contaId` (furo pré-existente).

- [ ] **Step 3: Verify manual:** `npm run dev`; editar lançamento EXTRATO → descrição não editável, nota salva; editar MANUAL → descrição editável. Forjar via devtools (remover `readOnly`, alterar, salvar) em EXTRATO → descrição inalterada.

- [ ] **Step 4: `npx tsc --noEmit`** → limpo. **Commit** `feat: nota on edit page; lock description for imported entries`

---

### Task 4: Busca descrição OU nota + CSV

**Files:**
- Modify: `src/app/(app)/lancamentos/page.tsx:35`
- Modify: `src/app/api/export/lancamentos/route.ts:37,48-56`
- Modify: `src/components/lancamentos/busca-input.tsx` (placeholder)

**Interfaces:**
- Consumes: `filtroBusca` (Task 1).

- [ ] **Step 1:** Trocar `where.descricao = {...}` por `Object.assign(where, filtroBusca(sp.busca))` na página e na rota de export.
- [ ] **Step 2:** CSV: header `["Data","Descrição","Nota","Tipo","Valor","Status","Categoria","Conta"]`; célula Nota com mesmo escape de aspas da descrição (`""`), vazio quando null.
- [ ] **Step 3:** Placeholder "Buscar descrição ou nota…"; largura `w-56`.
- [ ] **Step 4: Verify:** dev, lançamento com nota "viagem" e descrição sem a palavra → buscar "viag" acha; exportar CSV → coluna Nota preenchida. `npx tsc --noEmit` limpo.
- [ ] **Step 5: Commit** `feat: search and export include nota`

---

### Task 5: Exibir Nota na tabela e no card

**Files:**
- Modify: `src/components/lancamentos/lancamentos-table.tsx` (`LancamentoRow` + célula Descrição)
- Modify: `src/components/lancamentos/lancamento-card.tsx`

**Interfaces:**
- Produces: `LancamentoRow` ganha `nota: string | null` (page já passa via spread do `findMany`).

- [ ] **Step 1:** Desktop: na mesma linha da descrição, `<span className="truncate text-muted-foreground italic" title={l.nota}>· {l.nota}</span>` quando houver; container com `min-w-0` + `max-w` p/ truncar sem estourar tabela.
- [ ] **Step 2:** Card mobile: `<p className="text-xs italic text-muted-foreground line-clamp-2">{l.nota}</p>` abaixo da descrição, antes da data.
- [ ] **Step 3: Verify** visual em dev nos dois breakpoints com nota de 280 chars → sem quebra de layout. **Commit** `feat: show nota next to description`

---

### Task 6: Seleção + barra fixa + diálogo de edição em massa

**Files:**
- Create: `src/components/lancamentos/barra-selecao.tsx`
- Create: `src/components/lancamentos/edicao-massa-dialog.tsx`
- Modify: `src/components/lancamentos/lancamentos-table.tsx`
- Modify: `src/components/lancamentos/lancamento-card.tsx`
- Modify: `src/app/(app)/lancamentos/page.tsx` (passar `categorias`, `contas` para a tabela)

**Interfaces:**
- Consumes: `editarLancamentosEmMassa`, `EdicaoMassaInput`, `NotaOp` (Tasks 1-2).
- Produces:
  ```ts
  // lancamentos-table.tsx
  interface LancamentosTableProps {
    lancamentos: LancamentoRow[]
    categorias: { id: string; nome: string }[]
    contas: { id: string; nome: string }[]
  }
  // lancamento-card.tsx
  interface LancamentoCardProps { lancamento: LancamentoRow; selecionado: boolean; onToggle: () => void }
  // barra-selecao.tsx
  export function BarraSelecao(p: { count: number; onEditar: () => void; onLimpar: () => void }): JSX.Element | null
  // edicao-massa-dialog.tsx
  export function EdicaoMassaDialog(p: {
    open: boolean; onOpenChange: (o: boolean) => void; ids: string[];
    categorias: {id:string;nome:string}[]; contas: {id:string;nome:string}[];
    onSucesso: () => void
  }): JSX.Element
  ```

- [ ] **Step 1: Seleção na tabela:** `useState<Set<string>>`. Zerar quando a lista muda: `useEffect` dependente de `lancamentos.map(l=>l.id).join(",")`. Coluna nova à esquerda com `<input type="checkbox" aria-label="Selecionar {descricao}">`; cabeçalho com "selecionar todos" (`indeterminate` via ref quando parcial). Linha selecionada: `bg-muted/50`.
- [ ] **Step 2: Card:** checkbox no canto superior esquerdo (antes do ícone de tipo), `aria-label` igual; ring destacado quando `selecionado`.
- [ ] **Step 3: `BarraSelecao`:** retorna `null` se `count===0`; `fixed bottom-4 left-1/2 -translate-x-1/2 z-50`, card com "`N` selecionado(s)", botões `Editar` e `Limpar`. Respeitar safe-area no mobile (`pb-[env(safe-area-inset-bottom)]`).
- [ ] **Step 4: `EdicaoMassaDialog`:** título "Editar `N` lançamento(s)". Selects nativos (mesmo estilo dos filtros) com valor sentinela `"__manter__"` → `undefined`, `""` → `null`:
  - Categoria: Não alterar / Sem categoria / lista.
  - Conta (só se `contas.length>0`): Não alterar / Sem conta / lista.
  - Status: Não alterar / Realizado / Pendente / Pago / Vencido.
  - Nota: select Não alterar / Substituir / Remover; quando "Substituir", `<Input maxLength={280}>` obrigatório.
  - Botão "Aplicar" desabilitado se tudo "Não alterar" ou Substituir com texto vazio; `useTransition` p/ pending. Resultado `error` → `toast.error(error)`, mantém aberto; `ok` → `toast.success("N lançamento(s) atualizado(s)")`, fecha, `onSucesso()` (limpa seleção).
- [ ] **Step 5: page.tsx** passa `categorias`/`contas` (só `id`,`nome`) para `LancamentosTable`.
- [ ] **Step 6: Verify manual (dev):** selecionar 4 → barra "4 selecionados" → Editar → Categoria X → Aplicar → toast "4 lançamentos atualizados", categorias atualizadas, seleção zerada. Repetir com Nota "Viagem SP" e buscar "viagem SP" → os 4 aparecem. Trocar mês com seleção ativa → barra some. Testar em viewport mobile (cards).
- [ ] **Step 7: Commit** `feat: bulk edit lancamentos via selection bar and dialog`

---

### Task 7: Verificação final

- [ ] `npm run lint` → 0 erros.
- [ ] `npx tsc --noEmit` → 0 erros (projeto não tem script `typecheck`).
- [ ] `npm test` → todos passam.
- [ ] `npm run build` → sucesso.
- [ ] Projeto não tem e2e configurado → registrar no relato que cobertura e2e inexiste; verificação de UI foi manual (Tasks 3-6).
