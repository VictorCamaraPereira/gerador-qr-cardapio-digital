// Conta local do restaurante + dados isolados por usuário.
//
// Sem backend/serviço externo: contas e dados vivem no navegador
// (localStorage), cada restaurante no seu namespace. Senha só como
// hash PBKDF2-HMAC-SHA256 com salt (WebCrypto) — nunca texto puro.
//
// Limite honesto: auth 100% no navegador organiza e separa as contas
// neste aparelho, mas não é segurança de verdade contra quem tem
// acesso físico/devtools ao navegador. Pra produção, isso pede backend.

import { PRATOS, RESTAURANTE, type ItemPedido, type Prato } from "./cardapio";

export interface StorageLike {
  getItem(chave: string): string | null;
  setItem(chave: string, valor: string): void;
  removeItem(chave: string): void;
}

export interface Conta {
  id: string;
  nomeRestaurante: string;
  email: string;
  salt: string; // base64
  hash: string; // base64 (PBKDF2 da senha — nunca a senha)
  iteracoes: number;
  criadaEm: string;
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

const CHAVE_CONTAS = "sabor-brasa-contas-v1";
const CHAVE_SESSAO = "sabor-brasa-sessao-v1";
const CHAVE_PEDIDO_LEGADO = "sabor-brasa-pedido-demo";
const ITERACOES = 210_000;
const DURACAO_SESSAO_MS = 7 * 24 * 60 * 60 * 1000;

const chaveDados = (usuarioId: string) => `sabor-brasa-dados-v1:${usuarioId}`;

function paraBase64(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes));
}

function deBase64(texto: string): Uint8Array {
  return Uint8Array.from(atob(texto), (c) => c.charCodeAt(0));
}

async function derivar(senha: string, salt: Uint8Array, iteracoes: number): Promise<Uint8Array> {
  const chave = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(senha), "PBKDF2", false, ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations: iteracoes },
    chave, 256,
  );
  return new Uint8Array(bits);
}

async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return paraBase64(new Uint8Array(digest));
}

function comparacaoConstante(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

function novoId(): string {
  return paraBase64(crypto.getRandomValues(new Uint8Array(12)))
    .replace(/[+/=]/g, "").slice(0, 16);
}

function lerContas(storage: StorageLike): Conta[] {
  try {
    const dados = JSON.parse(storage.getItem(CHAVE_CONTAS) ?? "[]") as unknown;
    return Array.isArray(dados) ? (dados as Conta[]) : [];
  } catch {
    return [];
  }
}

function salvarContas(storage: StorageLike, contas: Conta[]): void {
  storage.setItem(CHAVE_CONTAS, JSON.stringify(contas));
}

export function emailValido(email: string): boolean {
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim().toLowerCase());
}

async function abrirSessao(storage: StorageLike, conta: Conta): Promise<UsuarioPublico> {
  const token = paraBase64(crypto.getRandomValues(new Uint8Array(32)));
  storage.setItem(CHAVE_SESSAO, JSON.stringify({
    usuarioId: conta.id,
    token,
    tokenHash: await hashToken(token),
    expiraEm: Date.now() + DURACAO_SESSAO_MS,
  }));
  return { id: conta.id, nomeRestaurante: conta.nomeRestaurante, email: conta.email };
}

export async function registrarConta(
  storage: StorageLike,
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
  if (senha.length < 8 || senha.length > 256) {
    throw new Error("Senha precisa de pelo menos 8 caracteres.");
  }
  const contas = lerContas(storage);
  if (contas.some((c) => c.email === email)) {
    throw new Error("Esse e-mail já tem conta — faz login, mano.");
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const conta: Conta = {
    id: novoId(),
    nomeRestaurante,
    email,
    salt: paraBase64(salt),
    hash: paraBase64(await derivar(senha, salt, ITERACOES)),
    iteracoes: ITERACOES,
    criadaEm: new Date().toISOString(),
  };
  contas.push(conta);
  salvarContas(storage, contas);
  // Conta nova nasce com cópia própria do cardápio de exemplo; a 1ª
  // conta ainda adota o pedido antigo (de antes do auth), se existir.
  const dados = dadosIniciais(nomeRestaurante);
  if (contas.length === 1) {
    const legado = storage.getItem(CHAVE_PEDIDO_LEGADO);
    if (legado) {
      try {
        const pedido = JSON.parse(legado) as ItemPedido[];
        if (Array.isArray(pedido)) dados.pedido = pedido;
      } catch { /* pedido legado quebrado: ignora */ }
      storage.removeItem(CHAVE_PEDIDO_LEGADO);
    }
  }
  salvarDados(storage, conta.id, dados);
  return abrirSessao(storage, conta);
}

export async function entrarConta(
  storage: StorageLike,
  email: string,
  senha: string,
): Promise<UsuarioPublico> {
  email = email.trim().toLowerCase();
  const conta = lerContas(storage).find((c) => c.email === email);
  if (!conta) {
    // Gasta o mesmo tempo do PBKDF2: não entrega se a conta existe.
    await derivar(senha, new Uint8Array(16), ITERACOES);
    throw new Error("E-mail ou senha incorretos.");
  }
  const derivado = await derivar(senha, deBase64(conta.salt), conta.iteracoes);
  if (!comparacaoConstante(derivado, deBase64(conta.hash))) {
    throw new Error("E-mail ou senha incorretos.");
  }
  return abrirSessao(storage, conta);
}

export async function sessaoAtual(storage: StorageLike): Promise<UsuarioPublico | null> {
  try {
    const bruto = storage.getItem(CHAVE_SESSAO);
    if (!bruto) return null;
    const sessao = JSON.parse(bruto) as {
      usuarioId: string; token: string; tokenHash: string; expiraEm: number;
    };
    if (!sessao.token || Date.now() > sessao.expiraEm) return null;
    if ((await hashToken(sessao.token)) !== sessao.tokenHash) return null;
    const conta = lerContas(storage).find((c) => c.id === sessao.usuarioId);
    if (!conta) return null;
    return { id: conta.id, nomeRestaurante: conta.nomeRestaurante, email: conta.email };
  } catch {
    return null;
  }
}

export function sairConta(storage: StorageLike): void {
  storage.removeItem(CHAVE_SESSAO);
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

export function carregarDados(
  storage: StorageLike,
  usuario: UsuarioPublico,
): DadosRestaurante {
  try {
    const bruto = storage.getItem(chaveDados(usuario.id));
    if (!bruto) return dadosIniciais(usuario.nomeRestaurante);
    const dados = JSON.parse(bruto) as Partial<DadosRestaurante>;
    const base = dadosIniciais(usuario.nomeRestaurante);
    return {
      nomeRestaurante: dados.nomeRestaurante || base.nomeRestaurante,
      urlBase: dados.urlBase || base.urlBase,
      mesa: Math.max(1, Math.floor(dados.mesa ?? base.mesa)),
      pratos: Array.isArray(dados.pratos) ? dados.pratos : base.pratos,
      pedido: Array.isArray(dados.pedido) ? dados.pedido : [],
      incluirTaxa: dados.incluirTaxa ?? true,
      pessoas: Math.max(1, Math.floor(dados.pessoas ?? 2)),
    };
  } catch {
    return dadosIniciais(usuario.nomeRestaurante);
  }
}

export function salvarDados(
  storage: StorageLike,
  usuarioId: string,
  dados: DadosRestaurante,
): void {
  storage.setItem(chaveDados(usuarioId), JSON.stringify(dados));
}
