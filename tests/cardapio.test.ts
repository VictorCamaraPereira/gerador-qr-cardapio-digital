import { describe, expect, it } from "vitest";
import QRCode from "qrcode";
import {
  PRATOS, RESTAURANTE, adicionarAoPedido, agruparPorCategoria, buscarPrato,
  categorias, definirQuantidadePedido, desserializarPedido, filtrarPratos,
  formatarBRL, montarUrlDaMesa, nomeArquivoQr, normalizarTexto, resumirConta,
  selosDoPrato, serializarPedido, tempoEstimadoPedido, textoDoPedidoParaQr,
  validarUrlCardapio, type Prato,
} from "../src/lib/cardapio";

const picanha = buscarPrato("picanha-brasa") as Prato;
const pudim = buscarPrato("pudim") as Prato;

describe("cardápio fictício", () => {
  it("pratos com ids únicos, preços positivos e categorias", () => {
    expect(new Set(PRATOS.map((p) => p.id)).size).toBe(PRATOS.length);
    expect(PRATOS.every((p) => p.preco > 0 && p.tempoPreparoMin > 0)).toBe(true);
    expect(categorias()).toEqual(["Entradas", "Pratos principais", "Pizzas", "Sobremesas", "Bebidas"]);
  });
  it("agrupa por categoria preservando a ordem do menu", () => {
    const grupos = agruparPorCategoria(PRATOS);
    expect(grupos.map((g) => g.categoria)).toEqual(categorias());
    expect(grupos.reduce((soma, g) => soma + g.pratos.length, 0)).toBe(PRATOS.length);
    expect(agruparPorCategoria([])).toEqual([]);
  });
  it("selos refletem destaque, vegetariano, glúten e picância", () => {
    expect(selosDoPrato(picanha)).toContain("⭐ Destaque do chef");
    expect(selosDoPrato(picanha)).toContain("🌾 Sem glúten");
    const calabresa = buscarPrato("pizza-calabresa") as Prato;
    expect(selosDoPrato(calabresa)).toContain("🌶️🌶️🌶️");
    expect(selosDoPrato(buscarPrato("agua-mineral") as Prato)).not.toContain("⭐ Destaque do chef");
  });
});

describe("busca e filtros", () => {
  it("normaliza acentos", () => {
    expect(normalizarTexto("  Limão ÇÃ ")).toBe("limao ca");
  });
  it("busca sem acento e com vários termos", () => {
    expect(filtrarPratos(PRATOS, { busca: "limao" }).map((p) => p.id)).toContain("limonada");
    expect(filtrarPratos(PRATOS, { busca: "pizza queijos" }).map((p) => p.id)).toEqual(["pizza-quatro-queijos"]);
    expect(filtrarPratos(PRATOS, { busca: "pizza pudim" })).toEqual([]);
  });
  it("filtra categoria, vegetariano, sem glúten, sem picante e destaques", () => {
    expect(filtrarPratos(PRATOS, { categoria: "Pizzas" }).every((p) => p.categoria === "Pizzas")).toBe(true);
    expect(filtrarPratos(PRATOS, { categoria: "Todas" })).toHaveLength(PRATOS.length);
    expect(filtrarPratos(PRATOS, { somenteVegetarianos: true }).every((p) => p.vegetariano)).toBe(true);
    expect(filtrarPratos(PRATOS, { somenteSemGluten: true }).every((p) => p.semGluten)).toBe(true);
    expect(filtrarPratos(PRATOS, { semPicante: true }).every((p) => p.picante === 0)).toBe(true);
    const destaques = filtrarPratos(PRATOS, { somenteDestaques: true });
    expect(destaques.length).toBeGreaterThanOrEqual(3);
    expect(destaques.every((p) => p.destaque)).toBe(true);
  });
  it("combina filtros (vegetariano + sem glúten + sobremesa)", () => {
    const r = filtrarPratos(PRATOS, { categoria: "Sobremesas", somenteVegetarianos: true, somenteSemGluten: true });
    expect(r.map((p) => p.id).sort()).toEqual(["frutas-estacao", "pudim"]);
  });
});

describe("pedido e conta", () => {
  it("adiciona, soma e ignora prato inexistente/quantidade inválida", () => {
    let pedido = adicionarAoPedido([], "picanha-brasa");
    pedido = adicionarAoPedido(pedido, "picanha-brasa", 1);
    expect(pedido).toEqual([{ pratoId: "picanha-brasa", quantidade: 2 }]);
    expect(adicionarAoPedido([], "prato-fantasma")).toEqual([]);
    expect(adicionarAoPedido([], "pudim", 0)).toEqual([]);
  });
  it("define quantidade e remove ao zerar, sem mutar o original", () => {
    const original = adicionarAoPedido([], "pudim", 2);
    expect(definirQuantidadePedido(original, "pudim", 5)[0].quantidade).toBe(5);
    expect(definirQuantidadePedido(original, "pudim", 0)).toEqual([]);
    expect(original[0].quantidade).toBe(2);
  });
  it("subtotal, taxa de serviço opcional, total e divisão", () => {
    const pedido = adicionarAoPedido(adicionarAoPedido([], "picanha-brasa"), "pudim", 2); // 139 + 36
    const comTaxa = resumirConta(pedido, { incluirTaxaServico: true, pessoas: 2 });
    expect(comTaxa).toMatchObject({ subtotal: 175, taxaServico: 17.5, total: 192.5, itens: 3, porPessoa: 96.25 });
    const semTaxa = resumirConta(pedido, { incluirTaxaServico: false, pessoas: 1 });
    expect(semTaxa).toMatchObject({ taxaServico: 0, total: 175, porPessoa: 175 });
  });
  it("divisão protege contra zero/negativo e pedido vazio zera", () => {
    expect(resumirConta(adicionarAoPedido([], "pudim"), { pessoas: 0 }).porPessoa).toBe(pudim.preco);
    expect(resumirConta([], { incluirTaxaServico: true, pessoas: 3 })).toMatchObject({ subtotal: 0, total: 0, itens: 0, porPessoa: 0 });
    expect(resumirConta([{ pratoId: "fantasma", quantidade: 2 }]).subtotal).toBe(0);
  });
  it("tempo estimado é o maior preparo (cozinha em paralelo)", () => {
    const pedido = adicionarAoPedido(adicionarAoPedido([], "picanha-brasa"), "pudim", 4);
    expect(tempoEstimadoPedido(pedido)).toBe(30);
    expect(tempoEstimadoPedido([])).toBe(0);
  });
});

describe("QR Code", () => {
  it("valida URL do cardápio", () => {
    expect(validarUrlCardapio(RESTAURANTE.urlCardapioPadrao).valida).toBe(true);
    expect(validarUrlCardapio("http://exemplo.com.br/menu").valida).toBe(true);
    expect(validarUrlCardapio("").valida).toBe(false);
    expect(validarUrlCardapio("cardapio sem protocolo").valida).toBe(false);
    expect(validarUrlCardapio("ftp://exemplo.com.br").valida).toBe(false);
    expect(validarUrlCardapio("https://localhost").valida).toBe(false);
  });
  it("monta URL da mesa preservando parâmetros existentes", () => {
    expect(montarUrlDaMesa("https://exemplo.com.br/menu", 7)).toBe("https://exemplo.com.br/menu?mesa=7");
    expect(montarUrlDaMesa("https://exemplo.com.br/menu?origem=qr", 3)).toContain("origem=qr");
    expect(montarUrlDaMesa("https://exemplo.com.br/menu?mesa=99", 4)).toContain("mesa=4");
    expect(montarUrlDaMesa("https://exemplo.com.br/menu", 0)).toContain("mesa=1");
  });
  it("texto do pedido pro QR tem mesa, itens e total", () => {
    const pedido = adicionarAoPedido(adicionarAoPedido([], "pizza-margherita"), "suco-laranja", 2);
    const texto = textoDoPedidoParaQr(pedido, 7, true);
    expect(texto).toContain("Mesa 7");
    expect(texto).toContain("1x Pizza margherita");
    expect(texto).toContain("2x Suco de laranja natural");
    expect(texto).toContain("Taxa de serviço (10%)");
    expect(texto).toContain("Total: R$");
    expect(textoDoPedidoParaQr(pedido, 7, false)).not.toContain("Taxa de serviço");
  });
  it("nome do arquivo PNG da mesa", () => {
    expect(nomeArquivoQr(7)).toBe("qr-cardapio-mesa-7.png");
    expect(nomeArquivoQr(0)).toBe("qr-cardapio-mesa-1.png");
  });
  it("gera QR Code de verdade (PNG em data URL) pra URL e pro pedido", async () => {
    const url = montarUrlDaMesa(RESTAURANTE.urlCardapioPadrao, 7);
    const pngUrl = await QRCode.toDataURL(url, { width: 360, margin: 2 });
    expect(pngUrl.startsWith("data:image/png;base64,")).toBe(true);
    expect(pngUrl.length).toBeGreaterThan(1000);
    const texto = textoDoPedidoParaQr(adicionarAoPedido([], "pudim", 2), 7);
    const pngPedido = await QRCode.toDataURL(texto, { width: 300, margin: 2 });
    expect(pngPedido.startsWith("data:image/png;base64,")).toBe(true);
    expect(pngPedido).not.toBe(pngUrl);
  });
});

describe("formatação e persistência", () => {
  it("formata moeda em pt-BR", () => {
    expect(formatarBRL(62)).toContain("62,00");
  });
  it("serializa e desserializa ida e volta, descartando lixo", () => {
    const pedido = adicionarAoPedido(adicionarAoPedido([], "pudim", 2), "suco-laranja");
    expect(desserializarPedido(serializarPedido(pedido))).toEqual(pedido);
    expect(desserializarPedido(null)).toEqual([]);
    expect(desserializarPedido("lixo")).toEqual([]);
    expect(desserializarPedido(JSON.stringify([
      { pratoId: "fantasma", quantidade: 1 },
      { pratoId: "pudim", quantidade: -2 },
      { pratoId: "suco-laranja", quantidade: 1.9 },
    ]))).toEqual([{ pratoId: "suco-laranja", quantidade: 1 }]);
  });
});

describe("regressões QA 18/12", () => {
  it("mesa NaN/negativa/gigante nunca vaza pra URL nem pro arquivo", () => {
    expect(montarUrlDaMesa("https://exemplo.com/cardapio", Number.NaN)).toContain("mesa=1");
    expect(montarUrlDaMesa("https://exemplo.com/cardapio", -5)).toContain("mesa=1");
    expect(montarUrlDaMesa("https://exemplo.com/cardapio", 100000)).toContain("mesa=999");
    expect(nomeArquivoQr(Number.NaN)).toBe("qr-cardapio-mesa-1.png");
  });
  it("pessoas NaN/infinito não quebra a divisão da conta", () => {
    const pedido = [{ pratoId: "pudim", quantidade: 1 }];
    expect(resumirConta(pedido, { pessoas: Number.NaN }).porPessoa).toBe(18);
    expect(resumirConta(pedido, { pessoas: Number.POSITIVE_INFINITY }).porPessoa).toBe(18);
  });
  it("quantidade fracionada/infinita é saneada", () => {
    expect(adicionarAoPedido([], "pudim", 1.5)).toEqual([{ pratoId: "pudim", quantidade: 1 }]);
    expect(adicionarAoPedido([], "pudim", Number.POSITIVE_INFINITY)).toEqual([]);
  });
  it("URL com senha embutida não vai pro QR", () => {
    expect(validarUrlCardapio("https://user:senha123@exemplo.com/cardapio").valida).toBe(false);
  });
  it("pedido salvo com item duplicado é fundido", () => {
    expect(desserializarPedido(JSON.stringify([
      { pratoId: "pudim", quantidade: 1 }, { pratoId: "pudim", quantidade: 2 },
    ]))).toEqual([{ pratoId: "pudim", quantidade: 3 }]);
  });
});
