<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import QRCode from "qrcode";
import {
  RESTAURANTE, adicionarAoPedido, agruparPorCategoria, buscarPrato,
  categorias, criarPrato, definirQuantidadePedido, filtrarPratos,
  formatarBRL, montarUrlDaMesa, nomeArquivoQr, resumirConta, selosDoPrato,
  tempoEstimadoPedido, textoDoPedidoParaQr, validarUrlCardapio,
  type ItemPedido, type Prato,
} from "./lib/cardapio";
import {
  agendarSalvarDados, buscarDados, coletarDadosLegados, entrarConta,
  flushSalvarDados, registrarConta, sairConta, sanearDados, sessaoAtual,
  type DadosRestaurante, type UsuarioPublico,
} from "./lib/auth";

// Conta do restaurante no servidor: sem login, sem cardápio. Cada
// conta tem o próprio cardápio, pedido e QR, sincronizados entre
// aparelhos (banco em Blob privado).
const usuario = ref<UsuarioPublico | null>(null);
const carregandoSessao = ref(true);
const modoAuth = ref<"entrar" | "criar">("entrar");
const authNome = ref("");
const authEmail = ref("");
const authSenha = ref("");
const authErro = ref("");
const authEnviando = ref(false);

const nomeRestaurante = ref<string>(RESTAURANTE.nome);
const pratos = ref<Prato[]>([]);
const novoPratoNome = ref("");
const novoPratoCategoria = ref("Pratos principais");
const novoPratoDescricao = ref("");
const novoPratoPreco = ref(39);
const erroPrato = ref("");

const busca = ref("");
const categoria = ref("Todas");
const somenteVegetarianos = ref(false);
const somenteSemGluten = ref(false);
const semPicante = ref(false);
const somenteDestaques = ref(false);

const pedido = ref<ItemPedido[]>([]);
const incluirTaxa = ref(true);
const pessoas = ref(2);
const mesa = ref(7);
const urlBase = ref<string>(RESTAURANTE.urlCardapioPadrao);
const qrImagem = ref("");
const qrPedidoImagem = ref("");
const avisoCopia = ref("");

const pratosVisiveis = computed(() =>
  filtrarPratos(pratos.value, {
    busca: busca.value, categoria: categoria.value,
    somenteVegetarianos: somenteVegetarianos.value,
    somenteSemGluten: somenteSemGluten.value,
    semPicante: semPicante.value, somenteDestaques: somenteDestaques.value,
  }),
);
const grupos = computed(() => agruparPorCategoria(pratosVisiveis.value));
const resumo = computed(() => resumirConta(pedido.value, { incluirTaxaServico: incluirTaxa.value, pessoas: pessoas.value }, pratos.value));
const tempoEstimado = computed(() => tempoEstimadoPedido(pedido.value, pratos.value));
const validacaoUrl = computed(() => validarUrlCardapio(urlBase.value));
const urlDaMesa = computed(() => (validacaoUrl.value.valida ? montarUrlDaMesa(urlBase.value, mesa.value) : ""));

const qtdNoPedido = (id: string) => pedido.value.find((i) => i.pratoId === id)?.quantidade ?? 0;

async function gerarQrs() {
  // QR tem limite de tamanho: URL/pedido gigante faz a lib lançar.
  // Sem o try, era rejeição solta e QR velho na tela sem aviso.
  try {
    qrImagem.value = urlDaMesa.value
      ? await QRCode.toDataURL(urlDaMesa.value, { width: 360, margin: 2, color: { dark: "#3d0a18", light: "#fffaf0" } })
      : "";
  } catch {
    qrImagem.value = "";
    avisoCopia.value = "URL longa demais pra virar QR Code — encurta aí, mano.";
  }
  try {
    qrPedidoImagem.value = pedido.value.length > 0
      ? await QRCode.toDataURL(
          textoDoPedidoParaQr(pedido.value, mesa.value, incluirTaxa.value, pratos.value, nomeRestaurante.value),
          { width: 300, margin: 2, color: { dark: "#3d0a18", light: "#fffaf0" } },
        )
      : "";
  } catch {
    qrPedidoImagem.value = "";
  }
}

watch([urlDaMesa, pedido, mesa, incluirTaxa, pratos], () => { void gerarQrs(); }, { deep: true });
// Persistência na conta: toda mudança salva no banco (debounce).
const carregadoPara = ref<string | null>(null);
watch([pratos, pedido, urlBase, mesa, incluirTaxa, pessoas, nomeRestaurante], () => {
  if (!usuario.value || carregadoPara.value !== usuario.value.id) return;
  const dados: DadosRestaurante = {
    nomeRestaurante: nomeRestaurante.value,
    urlBase: urlBase.value, mesa: mesa.value, pratos: pratos.value,
    pedido: pedido.value, incluirTaxa: incluirTaxa.value,
    pessoas: pessoas.value,
  };
  agendarSalvarDados(dados);
}, { deep: true });

async function aplicarDados(u: UsuarioPublico) {
  // Dados da conta no banco; conta nova começa com o cardápio de
  // exemplo, e dados legados deste aparelho sobem na primeira entrada.
  const legado = coletarDadosLegados(localStorage, u.email);
  let remoto: unknown = null;
  try { remoto = await buscarDados<unknown>(); } catch { remoto = null; }
  const dados = sanearDados(remoto ?? legado, u);
  nomeRestaurante.value = dados.nomeRestaurante;
  pratos.value = dados.pratos;
  pedido.value = dados.pedido;
  urlBase.value = dados.urlBase;
  mesa.value = dados.mesa;
  incluirTaxa.value = dados.incluirTaxa;
  pessoas.value = dados.pessoas;
  const mesaDaUrl = Number(new URLSearchParams(location.search).get("mesa"));
  if (mesaDaUrl >= 1) mesa.value = Math.floor(mesaDaUrl);
  usuario.value = u;
  carregadoPara.value = u.id;
  void gerarQrs();
}

async function enviarAuth() {
  authErro.value = "";
  authEnviando.value = true;
  try {
    const u = modoAuth.value === "criar"
      ? await registrarConta(authNome.value, authEmail.value, authSenha.value)
      : await entrarConta(authEmail.value, authSenha.value);
    authSenha.value = "";
    await aplicarDados(u);
  } catch (e) {
    authErro.value = e instanceof Error ? e.message : "Não deu pra entrar.";
  } finally {
    authEnviando.value = false;
  }
}

async function sair() {
  try { await flushSalvarDados(); } catch { /* sai mesmo assim */ }
  await sairConta();
  usuario.value = null;
  carregadoPara.value = null;
  pratos.value = [];
  pedido.value = [];
  qrImagem.value = "";
  qrPedidoImagem.value = "";
}

function adicionarPrato() {
  erroPrato.value = "";
  try {
    const prato = criarPrato({
      nome: novoPratoNome.value, categoria: novoPratoCategoria.value,
      descricao: novoPratoDescricao.value, preco: Number(novoPratoPreco.value),
    }, pratos.value);
    pratos.value = [...pratos.value, prato];
    novoPratoNome.value = "";
    novoPratoDescricao.value = "";
  } catch (e) {
    erroPrato.value = e instanceof Error ? e.message : "Não deu pra adicionar.";
  }
}

function removerPrato(id: string) {
  pratos.value = pratos.value.filter((p) => p.id !== id);
  pedido.value = pedido.value.filter((i) => i.pratoId !== id);
}

onMounted(async () => {
  const u = await sessaoAtual();
  if (u) await aplicarDados(u);
  carregandoSessao.value = false;
});

function baixarQr() {
  if (!qrImagem.value) return;
  const link = document.createElement("a");
  link.href = qrImagem.value;
  link.download = nomeArquivoQr(mesa.value);
  link.click();
}

async function copiarLink() {
  if (!urlDaMesa.value) return;
  try {
    await navigator.clipboard.writeText(urlDaMesa.value);
    avisoCopia.value = "Link copiado! 📋";
  } catch {
    avisoCopia.value = "Não consegui copiar — selecione o link e copie na mão.";
  }
}

function imprimirCardapio() {
  window.print();
}
</script>

<template>
  <main>
    <section v-if="carregandoSessao" class="capa">
      <div class="moldura"><p class="capa-slogan">Abrindo o cardápio…</p></div>
    </section>

    <section v-else-if="!usuario" class="capa" aria-label="Entrar ou criar conta">
      <div class="moldura login-moldura">
        <p class="capa-desde">✦ ÁREA DO RESTAURANTE ✦</p>
        <h1>{{ nomeRestaurante }}</h1>
        <p class="capa-slogan">Cria tua conta ou entra pra montar teu cardápio e teus QR Codes — cada restaurante só vê os próprios.</p>
        <div class="ornamento" aria-hidden>— ❦ —</div>
        <div class="categorias login-abas">
          <button :class="{ ativa: modoAuth === 'entrar' }" @click="modoAuth = 'entrar'">Entrar</button>
          <button :class="{ ativa: modoAuth === 'criar' }" @click="modoAuth = 'criar'">Criar conta</button>
        </div>
        <form class="login-form" @submit.prevent="enviarAuth">
          <label v-if="modoAuth === 'criar'">Nome do restaurante
            <input v-model="authNome" required maxlength="80" autocomplete="organization" placeholder="Ex.: Cantina da Ana" />
          </label>
          <label>E-mail
            <input v-model="authEmail" type="email" required autocomplete="email" placeholder="voce@exemplo.com" />
          </label>
          <label>Senha
            <input v-model="authSenha" type="password" required minlength="8"
                   :autocomplete="modoAuth === 'criar' ? 'new-password' : 'current-password'"
                   placeholder="mín. 8 caracteres" />
          </label>
          <p v-if="authErro" class="validacao erro" role="alert">{{ authErro }}</p>
          <button class="botao-principal" type="submit" :disabled="authEnviando">
            {{ authEnviando ? "Conferindo…" : modoAuth === "criar" ? "Criar conta e entrar" : "Entrar" }}
          </button>
        </form>
        <p class="nota-demo">Conta no servidor: cardápio e pedido sincronizam entre celular e PC (senha só como hash com salt). Demonstração: pratos e preços fictícios.</p>
      </div>
    </section>

    <template v-else>
    <header class="capa">
      <div class="moldura">
        <p class="capa-desde">✦ CARDÁPIO DIGITAL · DEMONSTRAÇÃO ✦</p>
        <h1>{{ nomeRestaurante }}</h1>
        <p class="capa-slogan">{{ RESTAURANTE.slogan }}</p>
        <div class="ornamento" aria-hidden>— ❦ —</div>
        <p class="capa-info">📍 {{ RESTAURANTE.endereco }}<br />🕐 {{ RESTAURANTE.horario }}</p>
      </div>
    </header>

    <div class="conta-bar nao-imprimir">
      <span>🍽️ <strong>{{ usuario.nomeRestaurante }}</strong> · {{ usuario.email }} — cardápio, pedido e QR só desta conta.</span>
      <button class="botao-secundario" @click="sair">Sair</button>
    </div>

    <div class="conteudo">
      <section class="cardapio" aria-label="Cardápio">
        <div class="controles nao-imprimir">
          <input v-model="busca" type="search" placeholder="🔎 Buscar picanha, risoto, pudim…" aria-label="Buscar prato" />
          <label><input v-model="somenteVegetarianos" type="checkbox" /> 🌱 Vegetariano</label>
          <label><input v-model="somenteSemGluten" type="checkbox" /> 🌾 Sem glúten</label>
          <label><input v-model="semPicante" type="checkbox" /> Sem picante</label>
          <label><input v-model="somenteDestaques" type="checkbox" /> ⭐ Destaques</label>
          <button class="botao-imprimir" @click="imprimirCardapio">🖨️ Imprimir cardápio</button>
        </div>

        <nav class="categorias nao-imprimir" aria-label="Categorias do cardápio">
          <button
            v-for="cat in ['Todas', ...categorias(pratos)]" :key="cat"
            :class="{ ativa: categoria === cat }" @click="categoria = cat"
          >{{ cat }}</button>
        </nav>

        <p v-if="pratosVisiveis.length === 0" class="vazio">🍽️ Nenhum prato nesse filtro… o chef sugere afrouxar um pouquinho.</p>

        <div v-for="grupo in grupos" :key="grupo.categoria" class="grupo">
          <h2><span>{{ grupo.categoria }}</span></h2>
          <article v-for="prato in grupo.pratos" :key="prato.id" class="prato">
            <div class="prato-linha">
              <h3>{{ prato.emoji }} {{ prato.nome }}</h3>
              <span class="pontilhado" aria-hidden></span>
              <strong class="preco">{{ formatarBRL(prato.preco) }}</strong>
            </div>
            <p class="descricao">{{ prato.descricao }}</p>
            <div class="prato-rodape">
              <span class="selos">
                <span v-for="selo in selosDoPrato(prato)" :key="selo" class="selo">{{ selo }}</span>
                <span class="meta">★ {{ prato.avaliacao.toFixed(1).replace(".", ",") }} · ⏱️ {{ prato.tempoPreparoMin }} min</span>
              </span>
              <span v-if="qtdNoPedido(prato.id) === 0" class="nao-imprimir">
                <button class="botao-adicionar" @click="pedido = adicionarAoPedido(pedido, prato.id, 1, pratos)">Adicionar</button>
              </span>
              <span v-else class="stepper nao-imprimir">
                <button aria-label="Diminuir" @click="pedido = definirQuantidadePedido(pedido, prato.id, qtdNoPedido(prato.id) - 1, pratos)">−</button>
                <strong>{{ qtdNoPedido(prato.id) }}</strong>
                <button aria-label="Aumentar" @click="pedido = definirQuantidadePedido(pedido, prato.id, qtdNoPedido(prato.id) + 1, pratos)">+</button>
              </span>
              <button class="botao-remover-prato nao-imprimir" @click="removerPrato(prato.id)">Remover do meu cardápio</button>
            </div>
          </article>
        </div>

        <p class="nota-chef">— Preços fictícios de demonstração. Informe alergias ao garçom, por gentileza. —</p>
      </section>

      <aside class="lateral nao-imprimir">
        <section class="cartao qr-cartao" aria-label="Gerador de QR Code da mesa">
          <h2>📱 QR Code da mesa</h2>
          <p class="ajuda">O cliente aponta a câmera e cai direto no cardápio, já com o número da mesa.</p>
          <label>URL do cardápio
            <input v-model="urlBase" type="url" placeholder="https://cardapio.exemplo.com.br" />
          </label>
          <p :class="['validacao', validacaoUrl.valida ? 'ok' : 'erro']">{{ validacaoUrl.mensagem }}</p>
          <label>Número da mesa
            <input v-model.number="mesa" type="number" min="1" max="999" @change="mesa = Math.min(999, Math.max(1, Math.floor(mesa) || 1))" />
          </label>
          <div v-if="qrImagem" class="qr-placa">
            <p class="qr-mesa">MESA {{ mesa }}</p>
            <img :src="qrImagem" :alt="`QR Code do cardápio da mesa ${mesa}`" width="220" height="220" />
            <p class="qr-restaurante">{{ nomeRestaurante }}</p>
            <p class="qr-instrucao">Aponte a câmera e veja o cardápio</p>
          </div>
          <p v-if="urlDaMesa" class="qr-url">{{ urlDaMesa }}</p>
          <div class="qr-acoes">
            <button class="botao-principal" :disabled="!qrImagem" @click="baixarQr">⬇ Baixar PNG pra imprimir</button>
            <button class="botao-secundario" :disabled="!urlDaMesa" @click="copiarLink">Copiar link</button>
          </div>
          <p v-if="avisoCopia" class="aviso">{{ avisoCopia }}</p>
        </section>

        <section class="cartao" aria-label="Meu cardápio">
          <h2>📖 Meu cardápio</h2>
          <p class="ajuda">Adiciona prato teu — fica só na tua conta, tá ligado?</p>
          <form class="login-form" @submit.prevent="adicionarPrato">
            <label>Nome do prato
              <input v-model="novoPratoNome" required maxlength="80" placeholder="Ex.: Nhoque da casa" />
            </label>
            <label>Categoria
              <input v-model="novoPratoCategoria" maxlength="40" placeholder="Pratos principais" />
            </label>
            <label>Descrição
              <input v-model="novoPratoDescricao" maxlength="160" placeholder="Receita da casa…" />
            </label>
            <label>Preço (R$)
              <input v-model.number="novoPratoPreco" type="number" min="0.01" step="0.01" required />
            </label>
            <p v-if="erroPrato" class="validacao erro" role="alert">{{ erroPrato }}</p>
            <button class="botao-principal" type="submit">Adicionar ao meu cardápio</button>
          </form>
        </section>

        <section class="cartao conta" aria-label="Pedido da mesa">
          <h2>🧾 Pedido da mesa {{ mesa }}</h2>
          <p v-if="pedido.length === 0" class="ajuda">Nada pedido ainda. Que tal começar pelo bolinho de queijo coalho? 🧀</p>
          <template v-else>
            <ul class="itens">
              <li v-for="item in pedido" :key="item.pratoId">
                <span>{{ item.quantidade }}× {{ buscarPrato(item.pratoId, pratos)?.nome }}</span>
                <strong>{{ formatarBRL((buscarPrato(item.pratoId, pratos)?.preco ?? 0) * item.quantidade) }}</strong>
              </li>
            </ul>
            <p class="ajuda">⏱️ Tempo estimado da cozinha: ~{{ tempoEstimado }} min</p>
            <label class="taxa">
              <input v-model="incluirTaxa" type="checkbox" />
              Taxa de serviço ({{ RESTAURANTE.taxaServicoPercentual }}%)
            </label>
            <div class="resumo">
              <p><span>Subtotal</span><span>{{ formatarBRL(resumo.subtotal) }}</span></p>
              <p v-if="resumo.taxaServico > 0"><span>Taxa de serviço</span><span>{{ formatarBRL(resumo.taxaServico) }}</span></p>
              <p class="total"><span>Total</span><span>{{ formatarBRL(resumo.total) }}</span></p>
            </div>
            <label>Dividir entre
              <span class="dividir">
                <input v-model.number="pessoas" type="number" min="1" max="50" @change="pessoas = Math.min(50, Math.max(1, Math.floor(pessoas) || 1))" /> pessoas
                <strong>= {{ formatarBRL(resumo.porPessoa) }} pra cada</strong>
              </span>
            </label>
            <div v-if="qrPedidoImagem" class="qr-pedido">
              <img :src="qrPedidoImagem" alt="QR Code com o resumo do pedido" width="160" height="160" />
              <p>QR de conferência do pedido (texto com itens e total)</p>
            </div>
            <button class="botao-secundario" @click="pedido = []">Limpar pedido</button>
          </template>
          <p class="nota-demo">Demonstração de portfólio (Vue 3 + TypeScript): restaurante, pratos e preços fictícios; nenhum pedido real é enviado.</p>
        </section>
      </aside>
    </div>

    <footer>
      <p>{{ nomeRestaurante }} — cardápio digital + gerador de QR Code de demonstração. Dados 100% fictícios.</p>
    </footer>
    </template>
  </main>
</template>
