# Gerador de QR Code e Cardápio Digital — Sabor & Brasa (fictício)

Projeto de portfólio em **Vue 3 + TypeScript + Vite**: cardápio digital de restaurante com gerador de QR Code por mesa — o cliente aponta a câmera, abre o cardápio já identificado na mesa, monta o pedido e vê a conta.

> ⚠️ Demonstração: restaurante, pratos e preços são **100% fictícios**. A URL padrão do QR é um exemplo (`cardapio.exemplo.com.br`) e nenhum pedido real é enviado.

## Área do restaurante: conta e isolamento

Criar conta + login no menu impresso. Conta no servidor: senha só como
hash **scrypt com salt**, sessão em cookie HttpOnly de 7 dias. **Cada
restaurante só vê o próprio cardápio** (dá pra adicionar/remover
prato), **o próprio pedido e a própria URL/mesa do QR** — dados no
banco, isolados por conta e sincronizados entre aparelhos. Conta nova
nasce com cópia própria do cardápio de exemplo; dados legados deste
aparelho (inclusive o pedido pré-auth) migram na primeira entrada com
o mesmo e-mail.

## O que tem aqui

- **Cardápio** com 18 pratos fictícios agrupados por categoria, preço ligado por pontilhado igual menu impresso
- **Busca sem acento** e filtros: vegetariano 🌱, sem glúten 🌾, sem picante e destaques do chef ⭐ (com selos de picância 🌶️)
- **Pedido da mesa**: quantidades, subtotal, **taxa de serviço de 10% opcional**, **dividir a conta** entre pessoas e tempo estimado da cozinha
- **Gerador de QR Code de verdade** (biblioteca `qrcode`): URL validada + número da mesa (`?mesa=7`), prévia da plaquinha pra mesa, **baixar PNG** pra imprimir e copiar link
- **QR de conferência do pedido**: codifica o texto com itens, taxa e total
- **Imprimir cardápio** com CSS de impressão (esconde controles e painéis)
- Cardápio, pedido e QR salvos na conta no servidor (sincronizam); abrir com `?mesa=N` já seleciona a mesa
- **Identidade visual própria**: "menu impresso de restaurante" — papel creme, bordô/vinho, dourado envelhecido, serifada clássica, moldura dupla e ornamentos. Nada de neon futurista.

## Como rodar

```bash
npm install
npm run dev      # http://localhost:5173 (experimente ?mesa=7)
npm test         # testes automatizados (Vitest)
npm run build    # build de produção
npm run typecheck
```

## Estrutura

```
src/App.vue          # cardápio + gerador de QR + conta da mesa
src/style.css        # identidade menu impresso (+ impressão)
src/lib/cardapio.ts  # lógica pura: filtros, conta, URL/QR, prato novo
src/lib/auth.ts      # cliente da API: conta, sessão, sincronização
api/banco.ts         # contas/sessões/dados no Blob privado (ETag+retry)
api/servidor.ts      # função serverless /api/* (rewrite no vercel.json)
tests/cardapio.test.ts
tests/auth.test.ts   # auth + isolamento + sincronização
tests/banco.test.ts  # banco: cold start, ETag, isolamento
```

A regra de negócio fica em `src/lib/cardapio.ts`, separada da tela — inclusive a geração do QR é testada de verdade (PNG em data URL) nos testes automatizados.

## O que isso demonstra

- Vue 3 com Composition API (`ref`, `computed`, `watch`) + TypeScript — terceiro framework front do portfólio, ao lado de Next e React
- Geração de QR Code real com validação de URL e parâmetro de mesa
- Regras de conta de restaurante: taxa de serviço, divisão, tempo de cozinha
- Testes automatizados cobrindo a lógica inteira

## Banco de dados (gratuito) e sincronização

Conta, sessão e dados por conta moram no servidor, num documento JSON
em **Vercel Blob privado** (mesmo padrão do mini-SIEM/encurtador/uptime):
senha só como hash scrypt com salt, sessão em cookie HttpOnly (no banco
fica só o hash do token, 7 dias), escrita condicional por ETag com
retry em conflito. É isso que sincroniza entre celular e PC — o
`localStorage` só guarda preferência/rascunho e, na primeira entrada
com o mesmo e-mail, os dados legados deste aparelho migram pro banco
(as chaves antigas são apagadas). Sem `BLOB_READ_WRITE_TOKEN` (dev
local), o banco cai pra arquivo em `/tmp` e o `GET /api/saude` avisa
(`armazenamento`/`persistente`). Limite honesto: Blob não é Postgres —
é um documento por projeto, ótimo pra escala de portfólio; sem
recuperação de senha por e-mail.
