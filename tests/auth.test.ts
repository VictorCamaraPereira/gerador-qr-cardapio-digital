import { describe, expect, it } from "vitest";
import {
  carregarDados, entrarConta, registrarConta, sairConta, salvarDados,
  sessaoAtual, type StorageLike,
} from "../src/lib/auth";
import { adicionarAoPedido, criarPrato } from "../src/lib/cardapio";

function storageFake(): StorageLike & { mapa: Map<string, string> } {
  const mapa = new Map<string, string>();
  return {
    mapa,
    getItem: (k) => mapa.get(k) ?? null,
    setItem: (k, v) => void mapa.set(k, v),
    removeItem: (k) => void mapa.delete(k),
  };
}

describe("conta local (hash + salt, nunca texto puro)", () => {
  it("registra, abre sessão e não guarda a senha", async () => {
    const storage = storageFake();
    const usuario = await registrarConta(
      storage, "Sabor & Brasa", "dono@exemplo.com", "senha-super-secreta");
    expect(usuario.nomeRestaurante).toBe("Sabor & Brasa");
    const tudo = [...storage.mapa.values()].join("\n");
    expect(tudo).not.toContain("senha-super-secreta");
    expect(tudo).toContain('"salt"');
    expect((await sessaoAtual(storage))?.email).toBe("dono@exemplo.com");

    sairConta(storage);
    expect(await sessaoAtual(storage)).toBeNull();

    await expect(entrarConta(storage, "dono@exemplo.com", "errada-123"))
      .rejects.toThrow("E-mail ou senha incorretos");
    await expect(entrarConta(storage, "ninguem@exemplo.com", "errada-123"))
      .rejects.toThrow("E-mail ou senha incorretos");
    const deNovo = await entrarConta(storage, "DONO@exemplo.com", "senha-super-secreta");
    expect(deNovo.id).toBe(usuario.id);
  });

  it("valida cadastro e barra e-mail duplicado", async () => {
    const storage = storageFake();
    await registrarConta(storage, "Um", "um@exemplo.com", "senha-boa-123");
    await expect(registrarConta(storage, "Outro", "UM@exemplo.com", "senha-boa-123"))
      .rejects.toThrow("já tem conta");
    await expect(registrarConta(storage, "Curto", "curto@exemplo.com", "123"))
      .rejects.toThrow("pelo menos 8");
    await expect(registrarConta(storage, "Sem Arroba", "invalido", "senha-boa-123"))
      .rejects.toThrow("E-mail inválido");
  });

  it("mesma senha em contas diferentes gera hash diferente (salt)", async () => {
    const storage = storageFake();
    await registrarConta(storage, "Um", "um@exemplo.com", "mesma-senha-123");
    await registrarConta(storage, "Dois", "dois@exemplo.com", "mesma-senha-123");
    const contas = JSON.parse(storage.mapa.get("sabor-brasa-contas-v1")!) as
      { salt: string; hash: string }[];
    expect(contas[0].salt).not.toBe(contas[1].salt);
    expect(contas[0].hash).not.toBe(contas[1].hash);
  });
});

describe("isolamento por restaurante", () => {
  it("cardápio, pedido e QR/URL de uma conta não vazam pra outra", async () => {
    const storage = storageFake();
    const ana = await registrarConta(storage, "Cantina da Ana", "ana@exemplo.com", "senha-da-ana");
    const bia = await registrarConta(storage, "Bar da Bia", "bia@exemplo.com", "senha-da-bia");

    // Ana personaliza: prato novo, pedido, URL do QR e mesa próprios.
    const dadosAna = carregarDados(storage, ana);
    const pratoAna = criarPrato(
      { nome: "Nhoque da Ana", categoria: "Massas", descricao: "Receita dela.", preco: 47 },
      dadosAna.pratos);
    dadosAna.pratos = [...dadosAna.pratos, pratoAna];
    dadosAna.pedido = adicionarAoPedido([], pratoAna.id, 2, dadosAna.pratos);
    dadosAna.urlBase = "https://cardapio.exemplo.com.br/cantina-da-ana";
    dadosAna.mesa = 12;
    salvarDados(storage, ana.id, dadosAna);

    const dadosBia = carregarDados(storage, bia);
    expect(dadosBia.nomeRestaurante).toBe("Bar da Bia");
    expect(dadosBia.pratos.some((p) => p.nome === "Nhoque da Ana")).toBe(false);
    expect(dadosBia.pedido).toEqual([]);
    expect(dadosBia.urlBase).not.toContain("cantina-da-ana");
    expect(dadosBia.mesa).toBe(7);

    // Excluir prato do exemplo numa conta não mexe na outra.
    dadosBia.pratos = dadosBia.pratos.filter((p) => p.id !== "pudim");
    salvarDados(storage, bia.id, dadosBia);
    expect(carregarDados(storage, ana).pratos.some((p) => p.id === "pudim")).toBe(true);
    expect(carregarDados(storage, ana).pedido).toHaveLength(1);
  });

  it("primeira conta adota o pedido antigo (pré-auth)", async () => {
    const storage = storageFake();
    storage.setItem("sabor-brasa-pedido-demo",
      JSON.stringify([{ pratoId: "pudim", quantidade: 3 }]));
    const usuario = await registrarConta(
      storage, "Sabor & Brasa", "dono@exemplo.com", "senha-boa-123");
    expect(carregarDados(storage, usuario).pedido)
      .toEqual([{ pratoId: "pudim", quantidade: 3 }]);
    expect(storage.getItem("sabor-brasa-pedido-demo")).toBeNull();
  });

  it("sessão adulterada/expirada não autentica", async () => {
    const storage = storageFake();
    await registrarConta(storage, "Um", "um@exemplo.com", "senha-boa-123");
    const sessao = JSON.parse(storage.mapa.get("sabor-brasa-sessao-v1")!);
    storage.setItem("sabor-brasa-sessao-v1",
      JSON.stringify({ ...sessao, token: "token-forjado" }));
    expect(await sessaoAtual(storage)).toBeNull();
    storage.setItem("sabor-brasa-sessao-v1",
      JSON.stringify({ ...sessao, expiraEm: Date.now() - 1000 }));
    expect(await sessaoAtual(storage)).toBeNull();
  });
});

describe("criarPrato (cardápio próprio)", () => {
  it("gera id único e valida nome/preço", () => {
    const storage = storageFake();
    void storage;
    const existentes = [{ id: "nhoque", nome: "Nhoque" }] as never[];
    const prato = criarPrato(
      { nome: "Nhoque", categoria: "", descricao: "", preco: 39.9 }, existentes);
    expect(prato.id).toBe("nhoque-2");
    expect(prato.preco).toBe(39.9);
    expect(() => criarPrato({ nome: "X", categoria: "", descricao: "", preco: 10 }, []))
      .toThrow("Nome do prato");
    expect(() => criarPrato({ nome: "Ok nome", categoria: "", descricao: "", preco: 0 }, []))
      .toThrow("Preço");
  });
});
