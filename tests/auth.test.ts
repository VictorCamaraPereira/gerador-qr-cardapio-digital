import { describe, expect, it } from "vitest";
import {
  buscarDados, coletarDadosLegados, dadosIniciais, entrarConta,
  registrarConta, sairConta, salvarDadosRemotos, sanearDados,
  sessaoAtual, type StorageLike,
} from "../src/lib/auth";
import { criarPrato } from "../src/lib/cardapio";

// API de mentirinha fiel: o fetch do cliente cai direto no núcleo do
// banco (mesmo código da Vercel) com backend em memória e jar de
// cookie — dá pra simular cold start e troca de aparelho.
import { CONFIG_BANCO, criarBanco, type BackendBanco, type EstadoBanco } from "../api/banco";

class BackendMemoria implements BackendBanco {
  nome = "memoria";
  persistente = true;
  documento: string | null = null;
  seq = 0;
  async carregar() {
    return this.documento === null
      ? null
      : { estado: JSON.parse(this.documento) as EstadoBanco, etag: `etag-${this.seq}` };
  }
  async salvar(estado: EstadoBanco) {
    this.documento = JSON.stringify(estado);
    this.seq++;
  }
}

function instalarApi() {
  const backend = new BackendMemoria();
  const banco = criarBanco(CONFIG_BANCO, backend);
  let cookie = "";
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    const resposta = await banco.processar({
      metodo: init?.method ?? "GET",
      rota: String(url).replace(/^\/api\//, ""),
      corpo: init?.body ? JSON.parse(String(init.body)) : undefined,
      cookie: cookie || null,
    });
    if (resposta.setCookie) {
      cookie = resposta.setCookie.includes("Max-Age=0") ? "" : resposta.setCookie.split(";")[0];
    }
    return {
      ok: resposta.status >= 200 && resposta.status < 300,
      status: resposta.status,
      json: async () => resposta.corpo,
    } as Response;
  }) as typeof fetch;
  return { backend, trocarAparelho: () => { cookie = ""; } };
}

describe("conta do restaurante (servidor)", () => {
  it("registra, abre sessão e não guarda a senha no banco", async () => {
    const { backend } = instalarApi();
    const usuario = await registrarConta("Sabor & Brasa", "dono@exemplo.com", "senha-super-secreta");
    expect(usuario.nomeRestaurante).toBe("Sabor & Brasa");
    expect(backend.documento).not.toContain("senha-super-secreta");
    expect((await sessaoAtual())?.email).toBe("dono@exemplo.com");
    await sairConta();
    expect(await sessaoAtual()).toBeNull();
  });

  it("valida cadastro, barra duplicado e login errado é genérico", async () => {
    instalarApi();
    await registrarConta("Sabor & Brasa", "dono@exemplo.com", "senha-super-secreta");
    await expect(registrarConta("Outro", "DONO@exemplo.com", "outra-senha-123")).rejects.toThrow();
    await expect(registrarConta("Outro", "sem-arroba", "outra-senha-123")).rejects.toThrow("E-mail inválido.");
    await expect(registrarConta("Outro", "outro@exemplo.com", "curta")).rejects.toThrow(/pelo menos 8/);
    await sairConta();
    await expect(entrarConta("dono@exemplo.com", "senha-errada-123")).rejects.toThrow("E-mail ou senha não conferem.");
    await expect(entrarConta("ninguem@exemplo.com", "senha-errada-123")).rejects.toThrow("E-mail ou senha não conferem.");
  });

  it("cardápio sincroniza entre aparelhos e não vaza pra outra conta", async () => {
    const { trocarAparelho } = instalarApi();
    const dono = await registrarConta("Sabor & Brasa", "dono@exemplo.com", "senha-super-secreta");
    const dados = dadosIniciais(dono.nomeRestaurante);
    dados.pratos = dados.pratos.slice(0, 2);
    await salvarDadosRemotos(dados);
    await sairConta();

    await registrarConta("Cantina da Ana", "ana@exemplo.com", "senha-da-ana-123");
    expect(await buscarDados()).toBeNull();
    await sairConta();

    trocarAparelho();
    await entrarConta("dono@exemplo.com", "senha-super-secreta");
    const voltaram = sanearDados(await buscarDados(), dono);
    expect(voltaram.pratos).toHaveLength(2);
    expect(voltaram.nomeRestaurante).toBe("Sabor & Brasa");
  });

  it("migra legado deste aparelho (conta e pedido pré-auth) e apaga chaves", () => {
    const mapa = new Map<string, string>([
      ["sabor-brasa-contas-v1", JSON.stringify([{ id: "velho1", email: "dono@exemplo.com" }])],
      ["sabor-brasa-sessao-v1", "{}"],
      ["sabor-brasa-dados-v1:velho1", JSON.stringify({ nomeRestaurante: "Sabor & Brasa", pratos: [] })],
    ]);
    const storage: StorageLike = {
      getItem: (k) => mapa.get(k) ?? null,
      setItem: (k, v) => void mapa.set(k, v),
      removeItem: (k) => void mapa.delete(k),
    };
    expect(coletarDadosLegados(storage, "dono@exemplo.com")).toEqual({ nomeRestaurante: "Sabor & Brasa", pratos: [] });
    expect(mapa.size).toBe(0);

    mapa.set("sabor-brasa-pedido-demo", JSON.stringify([{ pratoId: "p1", quantidade: 2 }]));
    expect(coletarDadosLegados(storage, "dono@exemplo.com")).toEqual({ pedido: [{ pratoId: "p1", quantidade: 2 }] });
    expect(mapa.size).toBe(0);
  });

  it("dados quebrados são saneados na leitura (mesa/pessoas/prato/pedido)", () => {
    const usuario = { id: "u1", nomeRestaurante: "Sabor & Brasa", email: "dono@exemplo.com" };
    const dados = sanearDados(
      { mesa: -5, pessoas: 999, pratos: [{ id: "x" }, null], pedido: [{ pratoId: "nada", quantidade: 1 }] },
      usuario,
    );
    expect(dados.mesa).toBeGreaterThanOrEqual(1);
    expect(dados.pessoas).toBeLessThanOrEqual(50);
    expect(dados.pratos).toEqual([]);
    expect(dados.pedido).toEqual([]);
    expect(sanearDados(null, usuario).pratos.length).toBeGreaterThan(0);
  });
});

describe("criarPrato (cardápio próprio)", () => {
  it("gera id único e valida nome/preço", () => {
    const base = dadosIniciais("Sabor & Brasa").pratos;
    const novo = criarPrato({ nome: "Moqueca da casa", categoria: "Pratos principais", descricao: "Com pirão", preco: 59.9 }, base);
    expect(base.some((p) => p.id === novo.id)).toBe(false);
    expect(() => criarPrato({ nome: "x", categoria: "Pratos principais", descricao: "", preco: 10 }, base)).toThrow();
  });
});
