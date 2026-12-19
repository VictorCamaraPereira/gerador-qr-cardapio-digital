# Gerador de QR Code e Cardápio Digital — Sabor & Brasa (fictício)

Projeto de portfólio em **Vue 3 + TypeScript + Vite**: cardápio digital de restaurante com gerador de QR Code por mesa. O cliente aponta a câmera, abre o cardápio já identificado na mesa, monta o pedido e vê a conta.

> ⚠️ Demonstração: restaurante, pratos e preços são **100% fictícios**. A URL padrão do QR é um exemplo (`cardapio.exemplo.com.br`) e nenhum pedido real é enviado.

## Área do restaurante: conta e isolamento

O login fica no menu impresso: dá pra criar conta e entrar por ali. A conta fica no servidor, com senha guardada só como hash **scrypt com salt** e sessão em cookie HttpOnly de 7 dias. **Cada restaurante só vê o próprio cardápio** (dá pra adicionar e remover prato), **o próprio pedido e a própria URL/mesa do QR**. Os dados ficam no banco, isolados por conta e sincronizados entre aparelhos. Conta nova nasce com uma cópia própria do cardápio de exemplo, e os dados legados deste aparelho, incluindo o pedido de antes da autenticação, migram na primeira entrada com o mesmo e-mail.

## O que tem aqui

- **Cardápio** com 18 pratos fictícios agrupados por categoria, com preço ligado por pontilhado igual ao menu impresso
- **Busca sem acento** e filtros: vegetariano 🌱, sem glúten 🌾, sem picante e destaques do chef ⭐, com selos de picância 🌶️
- **Pedido da mesa**: quantidades, subtotal, **taxa de serviço de 10% opcional**, **divisão da conta** entre pessoas e tempo estimado da cozinha
- **Gerador de QR Code de verdade** (biblioteca `qrcode`): URL validada + número da mesa (`?mesa=7`), prévia da plaquinha pra mesa, **download em PNG** pra imprimir e opção de copiar o link
- **QR de conferência do pedido**, com o texto dos itens, taxa e total
- **Impressão do cardápio** com CSS próprio, escondendo controles e painéis
- Cardápio, pedido e QR salvos na conta no servidor, sincronizando entre aparelhos; abrir com `?mesa=N` já seleciona a mesa
- **Visual próprio**, no estilo menu impresso de restaurante: papel creme, bordô/vinho, dourado envelhecido, fonte serifada clássica, moldura dupla e ornamentos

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
src/style.css        # visual de menu impresso (+ impressão)
src/lib/cardapio.ts  # lógica pura: filtros, conta, URL/QR, prato novo
src/lib/auth.ts      # cliente da API: conta, sessão, sincronização
api/banco.ts         # contas/sessões/dados no Blob privado (ETag+retry)
api/servidor.ts      # função serverless /api/* (rewrite no vercel.json)
tests/cardapio.test.ts
tests/auth.test.ts   # auth + isolamento + sincronização
tests/banco.test.ts  # banco: cold start, ETag, isolamento
```

A regra de negócio fica em `src/lib/cardapio.ts`, separada da tela. A geração do QR também é testada de verdade, com PNG em data URL, nos testes automatizados.

## O que o projeto mostra

- Vue 3 com Composition API (`ref`, `computed`, `watch`) + TypeScript — terceiro framework de front do portfólio, ao lado de Next e React
- Geração de QR Code real, com validação de URL e parâmetro de mesa
- Regras da conta do restaurante: taxa de serviço, divisão e tempo de cozinha
- Testes automatizados cobrindo a lógica inteira

## Banco de dados e sincronização

Conta, sessão e dados de cada conta ficam no servidor, num documento JSON em **Vercel Blob privado** (mesmo padrão do mini-SIEM, do encurtador e do uptime): senha só como hash scrypt com salt, sessão em cookie HttpOnly (no banco fica só o hash do token, por 7 dias) e escrita condicional por ETag, com nova tentativa em caso de conflito. É isso que sincroniza entre celular e PC. O `localStorage` guarda só preferência e rascunho, e na primeira entrada com o mesmo e-mail os dados legados deste aparelho migram pro banco, com as chaves antigas apagadas. Sem `BLOB_READ_WRITE_TOKEN` (dev local), o banco cai pra arquivo em `/tmp`, e o `GET /api/saude` avisa a situação (`armazenamento`/`persistente`).

Limite: Blob não é Postgres. É um documento por projeto, o que funciona bem na escala de portfólio. Não tem recuperação de senha por e-mail.
