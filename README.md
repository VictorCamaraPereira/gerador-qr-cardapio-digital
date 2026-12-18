# Gerador de QR Code e Cardápio Digital — Sabor & Brasa (fictício)

Projeto de portfólio em **Vue 3 + TypeScript + Vite**: cardápio digital de restaurante com gerador de QR Code por mesa — o cliente aponta a câmera, abre o cardápio já identificado na mesa, monta o pedido e vê a conta.

> ⚠️ Demonstração: restaurante, pratos e preços são **100% fictícios**. A URL padrão do QR é um exemplo (`cardapio.exemplo.com.br`) e nenhum pedido real é enviado.

## Área do restaurante: conta e isolamento

Criar conta + login no menu impresso. Senha guardada só como hash
**PBKDF2-HMAC-SHA256 com salt** (WebCrypto) no navegador; sessão com
token + validade de 7 dias. **Cada restaurante só vê o próprio
cardápio** (dá pra adicionar/remover prato), **o próprio pedido e a
própria URL/mesa do QR** — dados namespaced por conta no
`localStorage`, sem serviço pago/externo. Conta nova nasce com cópia
própria do cardápio de exemplo; a primeira conta adota o pedido antigo
(pré-auth), se existir.

> Limite honesto: auth 100% no navegador separa as contas neste
> aparelho, mas não é segurança de verdade contra quem tem acesso ao
> navegador/devtools. Pra produção, isso pede backend.

## O que tem aqui

- **Cardápio** com 18 pratos fictícios agrupados por categoria, preço ligado por pontilhado igual menu impresso
- **Busca sem acento** e filtros: vegetariano 🌱, sem glúten 🌾, sem picante e destaques do chef ⭐ (com selos de picância 🌶️)
- **Pedido da mesa**: quantidades, subtotal, **taxa de serviço de 10% opcional**, **dividir a conta** entre pessoas e tempo estimado da cozinha
- **Gerador de QR Code de verdade** (biblioteca `qrcode`): URL validada + número da mesa (`?mesa=7`), prévia da plaquinha pra mesa, **baixar PNG** pra imprimir e copiar link
- **QR de conferência do pedido**: codifica o texto com itens, taxa e total
- **Imprimir cardápio** com CSS de impressão (esconde controles e painéis)
- Cardápio, pedido e QR salvos por conta no navegador (localStorage); abrir com `?mesa=N` já seleciona a mesa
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
src/lib/auth.ts      # conta local: PBKDF2+salt, sessão, dados por restaurante
tests/cardapio.test.ts
tests/auth.test.ts   # auth + isolamento entre restaurantes
```

A regra de negócio fica em `src/lib/cardapio.ts`, separada da tela — inclusive a geração do QR é testada de verdade (PNG em data URL) nos testes automatizados.

## O que isso demonstra

- Vue 3 com Composition API (`ref`, `computed`, `watch`) + TypeScript — terceiro framework front do portfólio, ao lado de Next e React
- Geração de QR Code real com validação de URL e parâmetro de mesa
- Regras de conta de restaurante: taxa de serviço, divisão, tempo de cozinha
- Testes automatizados cobrindo a lógica inteira
