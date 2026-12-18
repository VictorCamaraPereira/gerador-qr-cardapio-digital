// Lógica pura do cardápio digital + QR Code — sem Vue, sem DOM.
// Restaurante, pratos e preços são 100% fictícios (demonstração).

export interface Prato {
  id: string;
  nome: string;
  categoria: string;
  descricao: string;
  preco: number;
  emoji: string;
  vegetariano: boolean;
  semGluten: boolean;
  picante: 0 | 1 | 2 | 3;
  tempoPreparoMin: number;
  avaliacao: number;
  destaque?: boolean;
}

export interface ItemPedido {
  pratoId: string;
  quantidade: number;
}

export const RESTAURANTE = {
  nome: "Sabor & Brasa",
  slogan: "Cozinha de brasa e massa fresca, desde 2009",
  endereco: "Rua das Panelas, 456 — Vila Exemplo (endereço fictício)",
  horario: "Ter a Dom · 11h30 às 23h",
  urlCardapioPadrao: "https://cardapio.exemplo.com.br/sabor-e-brasa",
  taxaServicoPercentual: 10,
} as const;

export const PRATOS: Prato[] = [
  { id: "bruschetta", nome: "Bruschetta de tomate e manjericão", categoria: "Entradas", descricao: "Pão da casa tostado na brasa, tomate confitado e parmesão.", preco: 28, emoji: "🍅", vegetariano: true, semGluten: false, picante: 0, tempoPreparoMin: 10, avaliacao: 4.8 },
  { id: "bolinho-queijo", nome: "Bolinho de queijo coalho", categoria: "Entradas", descricao: "Crocante por fora, puxento por dentro, mel de engenho.", preco: 32, emoji: "🧀", vegetariano: true, semGluten: false, picante: 0, tempoPreparoMin: 12, avaliacao: 4.9, destaque: true },
  { id: "salada-caesar", nome: "Salada caesar da casa", categoria: "Entradas", descricao: "Alface romana, frango grelhado, croutons e molho da casa.", preco: 36, emoji: "🥗", vegetariano: false, semGluten: false, picante: 0, tempoPreparoMin: 8, avaliacao: 4.6 },
  { id: "picanha-brasa", nome: "Picanha na brasa (serve 2)", categoria: "Pratos principais", descricao: "Picanha fatiada, arroz biro-biro, farofa e vinagrete.", preco: 139, emoji: "🥩", vegetariano: false, semGluten: true, picante: 0, tempoPreparoMin: 30, avaliacao: 5.0, destaque: true },
  { id: "risoto-cogumelos", nome: "Risoto de cogumelos", categoria: "Pratos principais", descricao: "Arroz arbóreo, cogumelos salteados e queijo da serra.", preco: 68, emoji: "🍄", vegetariano: true, semGluten: true, picante: 0, tempoPreparoMin: 25, avaliacao: 4.9 },
  { id: "frango-parmegiana", nome: "Frango à parmegiana", categoria: "Pratos principais", descricao: "Empanado crocante, molho de tomate fresco e muçarela.", preco: 54, emoji: "🍗", vegetariano: false, semGluten: false, picante: 0, tempoPreparoMin: 22, avaliacao: 4.7 },
  { id: "moqueca", nome: "Moqueca de peixe da casa", categoria: "Pratos principais", descricao: "Peixe do dia, leite de coco, pimentões e pirão.", preco: 92, emoji: "🐟", vegetariano: false, semGluten: true, picante: 2, tempoPreparoMin: 28, avaliacao: 4.9 },
  { id: "massa-pesto", nome: "Massa fresca ao pesto", categoria: "Pratos principais", descricao: "Talharim da casa, pesto de manjericão e castanha.", preco: 58, emoji: "🍝", vegetariano: true, semGluten: false, picante: 0, tempoPreparoMin: 18, avaliacao: 4.8 },
  { id: "pizza-margherita", nome: "Pizza margherita", categoria: "Pizzas", descricao: "Molho de tomate, muçarela de búfala e manjericão fresco.", preco: 62, emoji: "🍕", vegetariano: true, semGluten: false, picante: 0, tempoPreparoMin: 20, avaliacao: 4.9, destaque: true },
  { id: "pizza-calabresa", nome: "Pizza calabresa apimentada", categoria: "Pizzas", descricao: "Calabresa artesanal, cebola roxa e pimenta da casa.", preco: 66, emoji: "🌶️", vegetariano: false, semGluten: false, picante: 3, tempoPreparoMin: 20, avaliacao: 4.7 },
  { id: "pizza-quatro-queijos", nome: "Pizza quatro queijos", categoria: "Pizzas", descricao: "Muçarela, gorgonzola, parmesão e catupiry.", preco: 72, emoji: "🧀", vegetariano: true, semGluten: false, picante: 0, tempoPreparoMin: 20, avaliacao: 4.8 },
  { id: "pudim", nome: "Pudim de leite condensado", categoria: "Sobremesas", descricao: "Receita da vó, calda de caramelo dourada.", preco: 18, emoji: "🍮", vegetariano: true, semGluten: true, picante: 0, tempoPreparoMin: 5, avaliacao: 5.0 },
  { id: "brownie", nome: "Brownie com sorvete de creme", categoria: "Sobremesas", descricao: "Brownie morninho, sorvete e calda de chocolate.", preco: 26, emoji: "🍫", vegetariano: true, semGluten: false, picante: 0, tempoPreparoMin: 8, avaliacao: 4.9 },
  { id: "frutas-estacao", nome: "Frutas da estação", categoria: "Sobremesas", descricao: "Seleção do dia com hortelã.", preco: 16, emoji: "🍓", vegetariano: true, semGluten: true, picante: 0, tempoPreparoMin: 5, avaliacao: 4.5 },
  { id: "suco-laranja", nome: "Suco de laranja natural", categoria: "Bebidas", descricao: "Espremido na hora, 400 ml.", preco: 14, emoji: "🍊", vegetariano: true, semGluten: true, picante: 0, tempoPreparoMin: 5, avaliacao: 4.8 },
  { id: "limonada", nome: "Limonada suíça", categoria: "Bebidas", descricao: "Limão batido com casca e leite condensado.", preco: 15, emoji: "🍋", vegetariano: true, semGluten: true, picante: 0, tempoPreparoMin: 5, avaliacao: 4.7 },
  { id: "cha-gelado", nome: "Chá gelado de hibisco", categoria: "Bebidas", descricao: "Hibisco com morango e hortelã, sem açúcar.", preco: 13, emoji: "🧋", vegetariano: true, semGluten: true, picante: 0, tempoPreparoMin: 4, avaliacao: 4.6 },
  { id: "agua-mineral", nome: "Água mineral (com ou sem gás)", categoria: "Bebidas", descricao: "Garrafa 500 ml, bem gelada.", preco: 7, emoji: "💧", vegetariano: true, semGluten: true, picante: 0, tempoPreparoMin: 2, avaliacao: 4.4 },
];

export function categorias(pratos: Prato[] = PRATOS): string[] {
  return [...new Set(pratos.map((p) => p.categoria))];
}

export function normalizarTexto(s: string): string {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

export interface FiltrosCardapio {
  busca?: string;
  categoria?: string;
  somenteVegetarianos?: boolean;
  somenteSemGluten?: boolean;
  semPicante?: boolean;
  somenteDestaques?: boolean;
}

export function filtrarPratos(pratos: Prato[], filtros: FiltrosCardapio = {}): Prato[] {
  const busca = normalizarTexto(filtros.busca ?? "");
  return pratos.filter((p) => {
    if (filtros.categoria && filtros.categoria !== "Todas" && p.categoria !== filtros.categoria) return false;
    if (filtros.somenteVegetarianos && !p.vegetariano) return false;
    if (filtros.somenteSemGluten && !p.semGluten) return false;
    if (filtros.semPicante && p.picante > 0) return false;
    if (filtros.somenteDestaques && !p.destaque) return false;
    if (busca) {
      const alvo = normalizarTexto(`${p.nome} ${p.categoria} ${p.descricao}`);
      if (!busca.split(/\s+/).every((termo) => alvo.includes(termo))) return false;
    }
    return true;
  });
}

export function agruparPorCategoria(pratos: Prato[]): { categoria: string; pratos: Prato[] }[] {
  return categorias(pratos).map((categoria) => ({
    categoria,
    pratos: pratos.filter((p) => p.categoria === categoria),
  }));
}

export function buscarPrato(id: string, pratos: Prato[] = PRATOS): Prato | undefined {
  return pratos.find((p) => p.id === id);
}

export function selosDoPrato(prato: Prato): string[] {
  const selos: string[] = [];
  if (prato.destaque) selos.push("⭐ Destaque do chef");
  if (prato.vegetariano) selos.push("🌱 Vegetariano");
  if (prato.semGluten) selos.push("🌾 Sem glúten");
  if (prato.picante > 0) selos.push("🌶️".repeat(prato.picante));
  return selos;
}

// ---------- Pedido da mesa ----------

const QTD_MAX = 999;
function qtdSaneada(quantidade: number): number {
  return Number.isFinite(quantidade) ? Math.min(QTD_MAX, Math.floor(quantidade)) : 0;
}

export function adicionarAoPedido(pedido: ItemPedido[], pratoId: string, quantidade = 1, pratos: Prato[] = PRATOS): ItemPedido[] {
  quantidade = qtdSaneada(quantidade);
  if (quantidade <= 0 || !buscarPrato(pratoId, pratos)) return pedido;
  const existente = pedido.find((i) => i.pratoId === pratoId);
  if (existente) {
    return pedido.map((i) => (i.pratoId === pratoId ? { ...i, quantidade: Math.min(QTD_MAX, i.quantidade + quantidade) } : i));
  }
  return [...pedido, { pratoId, quantidade }];
}

export function definirQuantidadePedido(pedido: ItemPedido[], pratoId: string, quantidade: number, pratos: Prato[] = PRATOS): ItemPedido[] {
  quantidade = qtdSaneada(quantidade);
  if (quantidade <= 0) return pedido.filter((i) => i.pratoId !== pratoId);
  if (pedido.some((i) => i.pratoId === pratoId)) {
    return pedido.map((i) => (i.pratoId === pratoId ? { ...i, quantidade } : i));
  }
  return buscarPrato(pratoId, pratos) ? [...pedido, { pratoId, quantidade }] : pedido;
}

// ---------- Cardápio próprio de cada conta ----------

export interface NovoPrato {
  nome: string;
  categoria: string;
  descricao: string;
  preco: number;
}

/** Valida e cria um prato do restaurante logado (id único no cardápio dele). */
export function criarPrato(novo: NovoPrato, existentes: Prato[]): Prato {
  const nome = novo.nome.trim();
  const categoria = novo.categoria.trim() || "Pratos principais";
  if (nome.length < 2 || nome.length > 80) {
    throw new Error("Nome do prato precisa de 2 a 80 caracteres.");
  }
  if (!Number.isFinite(novo.preco) || novo.preco <= 0 || novo.preco > 100000) {
    throw new Error("Preço precisa ser maior que zero.");
  }
  if (categoria.length > 40) throw new Error("Categoria longa demais (máx. 40 caracteres).");
  if (novo.descricao.trim().length > 160) throw new Error("Descrição longa demais (máx. 160 caracteres).");
  const base = normalizarTexto(nome).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "prato";
  let id = base;
  let n = 2;
  while (existentes.some((p) => p.id === id)) id = `${base}-${n++}`;
  return {
    id, nome, categoria,
    descricao: novo.descricao.trim() || "Prato da casa.",
    preco: arredondar(novo.preco),
    emoji: "🍽️", vegetariano: false, semGluten: false, picante: 0,
    tempoPreparoMin: 15, avaliacao: 5.0,
  };
}

export function arredondar(valor: number): number {
  return Math.round(valor * 100) / 100;
}

export interface ResumoConta {
  subtotal: number;
  taxaServico: number;
  total: number;
  itens: number;
  porPessoa: number;
}

export function resumirConta(
  pedido: ItemPedido[],
  opcoes: { incluirTaxaServico?: boolean; pessoas?: number } = {},
  pratos: Prato[] = PRATOS,
): ResumoConta {
  const subtotal = arredondar(pedido.reduce((soma, item) => {
    const prato = buscarPrato(item.pratoId, pratos);
    return soma + (prato ? prato.preco * item.quantidade : 0);
  }, 0));
  const taxaServico = opcoes.incluirTaxaServico ? arredondar((subtotal * RESTAURANTE.taxaServicoPercentual) / 100) : 0;
  const total = arredondar(subtotal + taxaServico);
  const pessoasBrutas = Math.floor(opcoes.pessoas ?? 1);
  const pessoas = Number.isFinite(pessoasBrutas) ? Math.min(50, Math.max(1, pessoasBrutas)) : 1;
  return {
    subtotal,
    taxaServico,
    total,
    itens: pedido.reduce((soma, i) => soma + i.quantidade, 0),
    porPessoa: arredondar(total / pessoas),
  };
}

export function tempoEstimadoPedido(pedido: ItemPedido[], pratos: Prato[] = PRATOS): number {
  // Cozinha faz os pratos em paralelo: vale o maior tempo, não a soma.
  return pedido.reduce((maior, item) => {
    const prato = buscarPrato(item.pratoId, pratos);
    return prato ? Math.max(maior, prato.tempoPreparoMin) : maior;
  }, 0);
}

// ---------- QR Code ----------

export function validarUrlCardapio(url: string): { valida: boolean; mensagem: string } {
  const texto = url.trim();
  if (!texto) return { valida: false, mensagem: "Informe a URL do cardápio." };
  try {
    const parsed = new URL(texto);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return { valida: false, mensagem: "A URL precisa começar com https:// (ou http://)." };
    }
    if (parsed.username || parsed.password) {
      return { valida: false, mensagem: "URL com usuário/senha não vai pro QR (vazaria pra quem escanear)." };
    }
    if (texto.length > 2048) return { valida: false, mensagem: "URL longa demais pro QR Code." };
    if (!parsed.hostname.includes(".")) return { valida: false, mensagem: "Domínio parece incompleto." };
    return { valida: true, mensagem: "URL pronta pra virar QR Code." };
  } catch {
    return { valida: false, mensagem: "URL inválida. Exemplo: https://cardapio.exemplo.com.br" };
  }
}

/** Mesa sempre inteira entre 1 e 999 (campo vazio/NaN vira 1, nunca "mesa=NaN"). */
export function mesaSaneada(mesa: number): number {
  const n = Math.floor(mesa);
  return Number.isFinite(n) ? Math.min(999, Math.max(1, n)) : 1;
}

export function montarUrlDaMesa(urlBase: string, mesa: number): string {
  const parsed = new URL(urlBase.trim());
  parsed.searchParams.set("mesa", String(mesaSaneada(mesa)));
  return parsed.toString();
}

export function textoDoPedidoParaQr(pedido: ItemPedido[], mesa: number, incluirTaxaServico = true, pratos: Prato[] = PRATOS, nomeRestaurante: string = RESTAURANTE.nome): string {
  const resumo = resumirConta(pedido, { incluirTaxaServico }, pratos);
  const linhas = [`${nomeRestaurante} — Mesa ${mesaSaneada(mesa)}`, ""];
  for (const item of pedido) {
    const prato = buscarPrato(item.pratoId, pratos);
    if (prato) linhas.push(`${item.quantidade}x ${prato.nome} — ${formatarBRL(prato.preco * item.quantidade)}`);
  }
  linhas.push("", `Subtotal: ${formatarBRL(resumo.subtotal)}`);
  if (resumo.taxaServico > 0) linhas.push(`Taxa de serviço (${RESTAURANTE.taxaServicoPercentual}%): ${formatarBRL(resumo.taxaServico)}`);
  linhas.push(`Total: ${formatarBRL(resumo.total)}`);
  return linhas.join("\n");
}

export function nomeArquivoQr(mesa: number): string {
  return `qr-cardapio-mesa-${mesaSaneada(mesa)}.png`;
}

// ---------- Formatação / persistência ----------

export function formatarBRL(valor: number): string {
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function serializarPedido(pedido: ItemPedido[]): string {
  return JSON.stringify(pedido);
}

export function desserializarPedido(json: string | null, pratos: Prato[] = PRATOS): ItemPedido[] {
  if (!json) return [];
  try {
    const dados = JSON.parse(json) as unknown;
    if (!Array.isArray(dados)) return [];
    const porPrato = new Map<string, number>();
    for (const i of dados) {
      if (typeof i !== "object" || i === null) continue;
      const item = i as ItemPedido;
      if (typeof item.pratoId !== "string" || typeof item.quantidade !== "number") continue;
      if (!buscarPrato(item.pratoId, pratos)) continue;
      const qtd = qtdSaneada(item.quantidade);
      if (qtd > 0) porPrato.set(item.pratoId, Math.min(QTD_MAX, (porPrato.get(item.pratoId) ?? 0) + qtd));
    }
    return [...porPrato.entries()].map(([pratoId, quantidade]) => ({ pratoId, quantidade }));
  } catch {
    return [];
  }
}
