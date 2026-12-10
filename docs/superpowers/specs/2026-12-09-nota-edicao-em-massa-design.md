# Nota + edição em massa de lançamentos — design

Data: 2026-12-09 · Tamanho: mudança pequena/média (1 coluna nova, 1 server action, UI de seleção)

## Por quê

- Extratos trazem descrições ruins ("PG *XPTO 1234"). Usuário quer anotar texto próprio e depois filtrar por ele.
- Recategorizar vários lançamentos hoje exige abrir um por um.

## Decisões do usuário

1. Campo novo chama **Nota** (texto livre, opcional).
2. **Descrição é identidade do lançamento** — entra no fingerprint de dedup (`src/lib/fingerprint.ts`). Não muda. Nota aparece **ao lado** da descrição.
3. Descrição travada na edição **só quando `origem = EXTRATO`**. Lançamento `MANUAL` continua editável.
4. Edição em massa: **checkbox por linha/card + barra fixa "N selecionados [Editar] [Limpar]" + diálogo** com Categoria, Conta, Status, Nota — cada um começa em "não alterar"; só o preenchido é aplicado.

## Abordagens consideradas (edição em massa)

| Opção | Troca | Escolha |
|---|---|---|
| 1. Checkbox + barra + diálogo | 1 clique a mais; cobre qualquer campo, inclusive Nota | **escolhida** |
| 2. Barra com dropdowns diretos | mais rápido p/ 1 campo; barra lotada no mobile, Nota não cabe | descartada |
| 3. Modo "Selecionar" | lista limpa; passo extra sempre, menos descobrível | descartada |

## Design

### Dados
- `Lancamento.nota String?` (máx. 280 chars, validado no zod). Aplicar com `prisma db push` (projeto tem drift — não usar `migrate dev`/`reset`).
- Fingerprint **não** usa nota.

### Nota — onde aparece
- Tabela desktop: ao lado da descrição, estilo secundário (ex.: `descrição · nota` em muted/itálico, truncado com `title` p/ texto completo).
- Card mobile: linha abaixo da descrição.
- Página editar: campo "Nota" (textarea curta). Modal de novo lançamento manual: campo "Nota" opcional.
- Export CSV: coluna "Nota".

### Filtro
- `busca` existente passa a casar `descricao OR nota` (insensitive) — na página e em `/api/export/lancamentos`. Placeholder: "Buscar descrição ou nota…".

### Trava da descrição
- Página editar: se `origem = EXTRATO`, input descrição `readOnly` + dica "Vem do extrato — use a Nota".
- Server action de edição ignora `descricao` recebida quando registro é `EXTRATO` (não confiar só no front).

### Edição em massa
- `LancamentosTable` vira dono do estado de seleção (`Set<id>`). Checkbox em cada linha + "selecionar todos" no cabeçalho (todos da página filtrada). Card mobile ganha checkbox sem quebrar link/ações existentes.
- Seleção limpa ao salvar e quando lista muda (filtro/mês).
- Barra fixa no rodapé quando ≥1 selecionado (`position: fixed` — layout raiz tem overflow-hidden).
- Diálogo (`ui/dialog.tsx`): Categoria / Conta / Status com opção "Não alterar"; Nota com 3 estados: não alterar / substituir por texto / remover.
- Server action `editarLancamentosEmMassa(ids, campos)`:
  - zod: `ids` 1..500 cuid; campos opcionais.
  - valida que `categoriaId`/`contaId` pertencem ao usuário.
  - `updateMany({ where: { id: { in: ids }, userId } })` — sem IDOR.
  - `revalidatePath` das páginas afetadas (lançamentos, dashboard, contas).
  - retorna qtd atualizada → toast "4 lançamentos atualizados".
- Montagem do payload de update em função pura testável (vitest).

## Não-objetivos
- Excluir em massa, editar data/valor/tipo em massa.
- Filtro dedicado só de Nota (busca cobre; separar depois se pedirem).
- Alterar descrição de lançamentos importados.

## Fica pro builder
- Visual exato da Nota ao lado da descrição e da barra (seguir tokens existentes).
- Como encaixar checkbox no `LancamentoCard` sem conflito com navegação.
