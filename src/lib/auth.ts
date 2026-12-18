// Conta do restaurante + cardápio/pedido/QR — agora no servidor
// (banco em Blob privado), sincronizando entre aparelhos. Cada conta
// tem o próprio cardápio; o navegador só guarda o cookie da sessão.
// Cliente da API do banco (Blob privado no servidor — ver api/banco.ts
// ou lib/banco.ts). Conta, sessão e dados por conta moram no servidor
// e sincronizam entre aparelhos; o navegador só guarda o cookie
// HttpOnly da sessão (nem o JS lê) e, no máximo, preferência/rascunho
// no localStorage.

export interface RespostaApi<T> {
  ok: boolean;
  status: number;
  corpo: T & { erros?: string[] };
}

export async function chamarApi<T>(
  rota: string,
  metodo: string,
  corpo?: unknown,
): Promise<RespostaApi<T>> {
  const resposta = await fetch(`/api/${rota}`, {
    method: metodo,
    credentials: "same-origin",
    headers: corpo === undefined ? undefined : { "Content-Type": "application/json" },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  let dados: T & { erros?: string[] };
  try {
    dados = (await resposta.json()) as T & { erros?: string[] };
  } catch {
    dados = { erros: ["Resposta estranha do servidor. Tenta de novo, mano."] } as T & { erros?: string[] };
  }
  return { ok: resposta.ok, status: resposta.status, corpo: dados };
}

const ERRO_REDE = "Sem conexão com o servidor. Confere a internet e tenta de novo, mano.";

/** Dados da conta logada no banco (null = conta nova, ainda sem dados). */
export async function buscarDados<T>(): Promise<T | null> {
  const { ok, corpo } = await chamarApi<{ dados: T | null }>("dados", "GET");
  if (!ok) throw new Error(corpo.erros?.[0] ?? ERRO_REDE);
  return corpo.dados;
}

/** Grava os dados da conta logada no banco (sincroniza entre aparelhos). */
export async function salvarDadosRemotos(dados: unknown): Promise<void> {
  const { ok, corpo } = await chamarApi<{ ok: boolean }>("dados", "PUT", { dados });
  if (!ok) throw new Error(corpo.erros?.[0] ?? ERRO_REDE);
}

// Salvamento com debounce: digitar/mexer não vira uma gravação por
// tecla; flushSalvarDados() garante o envio antes de sair da conta.
let timerSalvar: ReturnType<typeof setTimeout> | null = null;
let dadosPendentes: unknown;
let temPendente = false;
let ultimoErroSalvar: Error | null = null;

export function agendarSalvarDados(dados: unknown): void {
  dadosPendentes = dados;
  temPendente = true;
  if (timerSalvar) clearTimeout(timerSalvar);
  timerSalvar = setTimeout(() => { void flushSalvarDados().catch(() => {}); }, 600);
}

export async function flushSalvarDados(): Promise<void> {
  if (timerSalvar) { clearTimeout(timerSalvar); timerSalvar = null; }
  if (!temPendente) {
    if (ultimoErroSalvar) { const e = ultimoErroSalvar; ultimoErroSalvar = null; throw e; }
    return;
  }
  const dados = dadosPendentes;
  temPendente = false;
  dadosPendentes = undefined;
  try {
    await salvarDadosRemotos(dados);
    ultimoErroSalvar = null;
  } catch (e) {
    ultimoErroSalvar = e instanceof Error ? e : new Error(ERRO_REDE);
    throw ultimoErroSalvar;
  }
}

import { PRATOS, RESTAURANTE, desserializarPedido, mesaSaneada, type ItemPedido, type Prato } from "./cardapio";

export interface StorageLike {
  getItem(chave: string): string | null;
  setItem(chave: string, valor: string): void;
  removeItem(chave: string): void;
}

export interface UsuarioPublico {
  id: string;
  nomeRestaurante: string;
  email: string;
}

export interface DadosRestaurante {
  nomeRestaurante: string;
  urlBase: string;
  mesa: number;
  pratos: Prato[];
  pedido: ItemPedido[];
  incluirTaxa: boolean;
  pessoas: number;
}

export function emailValido(email: string): boolean {
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim().toLowerCase());
}

interface UsuarioApi { id: string; nome: string; email: string }
const paraPublico = (u: UsuarioApi): UsuarioPublico => ({ id: u.id, nomeRestaurante: u.nome, email: u.email });

async function pedirConta(rota: string, corpo: unknown): Promise<UsuarioPublico> {
  let resposta;
  try {
    resposta = await chamarApi<{ usuario: UsuarioApi }>(rota, "POST", corpo);
  } catch {
    throw new Error("Sem conexão com o servidor. Confere a internet e tenta de novo, mano.");
  }
  if (!resposta.ok) throw new Error(resposta.corpo.erros?.[0] ?? "Não deu pra entrar.");
  return paraPublico(resposta.corpo.usuario);
}

/** Cria a conta do restaurante no servidor e já entra logado. */
export async function registrarConta(
  nomeRestaurante: string,
  email: string,
  senha: string,
): Promise<UsuarioPublico> {
  nomeRestaurante = nomeRestaurante.trim();
  email = email.trim().toLowerCase();
  if (nomeRestaurante.length < 2 || nomeRestaurante.length > 80) {
    throw new Error("Informe o nome do restaurante (2 a 80 caracteres).");
  }
  if (!emailValido(email)) throw new Error("E-mail inválido.");
  if (senha.length < 8 || senha.length > 128) {
    throw new Error("Senha precisa de pelo menos 8 caracteres.");
  }
  return pedirConta("auth/cadastro", { nome: nomeRestaurante, email, senha });
}

/** Login no servidor. Erro genérico: não entrega se o e-mail existe. */
export async function entrarConta(email: string, senha: string): Promise<UsuarioPublico> {
  return pedirConta("auth/login", { email: email.trim().toLowerCase(), senha });
}

/** Usuário da sessão vigente (cookie conferido no servidor), ou null. */
export async function sessaoAtual(): Promise<UsuarioPublico | null> {
  try {
    const { ok, corpo } = await chamarApi<{ usuario: UsuarioApi | null }>("auth/eu", "GET");
    return ok && corpo.usuario ? paraPublico(corpo.usuario) : null;
  } catch {
    return null;
  }
}

/** Encerra a sessão no servidor (cardápio continua guardado na conta). */
export async function sairConta(): Promise<void> {
  try { await chamarApi("auth/sair", "POST", {}); } catch { /* sessão expira sozinha */ }
}

/**
 * Migração do aparelho: dados legados (localStorage, pré-banco) da
 * conta com este e-mail (ou o pedido pré-auth), pra subir pro banco
 * na primeira entrada. Apaga as chaves legadas depois de coletar.
 */
export function coletarDadosLegados(storage: StorageLike, email: string): unknown {
  try {
    const bruto = storage.getItem("sabor-brasa-contas-v1");
    const contas = bruto ? (JSON.parse(bruto) as unknown) : [];
    let achados: unknown = null;
    if (Array.isArray(contas)) {
      for (const c of contas as { id?: unknown; email?: unknown }[]) {
        if (typeof c?.id !== "string") continue;
        const chave = `sabor-brasa-dados-v1:${c.id}`;
        if (typeof c.email === "string" && c.email.trim().toLowerCase() === email.trim().toLowerCase()) {
          const dados = storage.getItem(chave);
          if (dados) { try { achados = JSON.parse(dados); } catch { achados = null; } }
        }
        storage.removeItem(chave);
      }
    }
    storage.removeItem("sabor-brasa-contas-v1");
    storage.removeItem("sabor-brasa-sessao-v1");
    if (!achados) {
      const legado = storage.getItem("sabor-brasa-pedido-demo");
      if (legado) {
        try { achados = { pedido: JSON.parse(legado) }; } catch { achados = null; }
      }
    }
    storage.removeItem("sabor-brasa-pedido-demo");
    return achados;
  } catch {
    return null;
  }
}

export function dadosIniciais(nomeRestaurante: string): DadosRestaurante {
  return {
    nomeRestaurante,
    urlBase: RESTAURANTE.urlCardapioPadrao,
    mesa: 7,
    // Cópia profunda: mexer no cardápio de uma conta não toca nas outras.
    pratos: PRATOS.map((p) => ({ ...p })),
    pedido: [],
    incluirTaxa: true,
    pessoas: 2,
  };
}

/** Saneia dados vindos do banco/legado: campo quebrado cai no padrão. */
export function sanearDados(
  bruto: unknown,
  usuario: UsuarioPublico,
): DadosRestaurante {
  try {
    if (!bruto || typeof bruto !== "object") return dadosIniciais(usuario.nomeRestaurante);
    const dados = bruto as Partial<DadosRestaurante>;
    const base = dadosIniciais(usuario.nomeRestaurante);
    // Prato quebrado no storage é descartado (avaliacao/preco faltando
    // derrubava a tela no toFixed); pedido passa pelo saneador.
    const pratos = Array.isArray(dados.pratos)
      ? dados.pratos.filter((x): x is Prato =>
          typeof x === "object" && x !== null &&
          typeof x.id === "string" && typeof x.nome === "string" &&
          typeof x.categoria === "string" && typeof x.descricao === "string" &&
          Number.isFinite(x.preco) && Number.isFinite(x.avaliacao) &&
          Number.isFinite(x.tempoPreparoMin) &&
          typeof x.picante === "number" && x.picante >= 0 && x.picante <= 3)
      : base.pratos;
    const pessoas = Math.floor(dados.pessoas ?? 2);
    return {
      nomeRestaurante: typeof dados.nomeRestaurante === "string" && dados.nomeRestaurante ? dados.nomeRestaurante : base.nomeRestaurante,
      urlBase: typeof dados.urlBase === "string" && dados.urlBase ? dados.urlBase : base.urlBase,
      mesa: mesaSaneada(dados.mesa ?? base.mesa),
      pratos,
      pedido: desserializarPedido(JSON.stringify(dados.pedido ?? []), pratos),
      incluirTaxa: dados.incluirTaxa ?? true,
      pessoas: Number.isFinite(pessoas) ? Math.min(50, Math.max(1, pessoas)) : 2,
    };
  } catch {
    return dadosIniciais(usuario.nomeRestaurante);
  }
}
