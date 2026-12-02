"use strict";

const formulario = document.getElementById("form-produto");
const destaques = document.getElementById("destaques");
const statusProduto = document.getElementById("status-produto");
const categorias = ["folhagens", "ceramica", "temperos"];
const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

let banco;
let produtos = [];
let produtoEmEdicao = null;

function abrirBanco() {
  return new Promise((resolve, reject) => {
    const pedido = indexedDB.open("VerdeEmCasa", 1);

    pedido.onupgradeneeded = function () {
      const db = pedido.result;
      db.createObjectStore("produtos", { keyPath: "id" });
      db.createObjectStore("config");
    };

    pedido.onsuccess = () => resolve(pedido.result);
    pedido.onerror = () => reject(pedido.error);
  });
}

function consultar(tabela, chave) {
  return new Promise((resolve, reject) => {
    const transacao = banco.transaction(tabela, "readonly");
    const dados = transacao.objectStore(tabela);
    const pedido = chave === undefined ? dados.getAll() : dados.get(chave);

    pedido.onsuccess = () => resolve(pedido.result);
    pedido.onerror = () => reject(pedido.error);
  });
}

function gravar(tabelas, operacao) {
  return new Promise((resolve, reject) => {
    const transacao = banco.transaction(tabelas, "readwrite");
    transacao.oncomplete = () => resolve();
    transacao.onabort = () => reject(transacao.error);
    transacao.onerror = () => reject(transacao.error);
    operacao(transacao);
  });
}

// Carrega o catálogo pelo AJAX apenas na primeira vez que o site é aberto.
async function carregarCatalogo() {
  const iniciado = await consultar("config", "iniciado");
  if (iniciado) return;

  const caminho = destaques ? "dados/produtos.json" : "../dados/produtos.json";
  const resposta = await fetch(caminho);
  if (!resposta.ok) {
    throw new Error("Não foi possível carregar os produtos iniciais.");
  }
  const catalogo = await resposta.json();

  await gravar(["produtos", "config"], (transacao) => {
    const config = transacao.objectStore("config");
    const pedido = config.get("iniciado");

    pedido.onsuccess = function () {
      if (pedido.result) return;
      const tabela = transacao.objectStore("produtos");
      for (const produto of catalogo) {
        tabela.put(produto);
      }
      config.put(true, "iniciado");
    };
  });
}

function criarElemento(tag, texto) {
  const elemento = document.createElement(tag);
  elemento.textContent = texto;
  return elemento;
}

function criarCartao(produto) {
  const cartao = document.createElement("article");
  cartao.id = produto.id;
  const titulo = criarElemento("h3", produto.nome);

  if (destaques) {
    const link = criarElemento("a", produto.nome);
    link.href = "paginas/produtos.html#" + encodeURIComponent(produto.id);
    titulo.replaceChildren(link);
  }

  const descricao = criarElemento("p", produto.descricao);
  const preco = document.createElement("p");
  preco.appendChild(criarElemento("strong", moeda.format(produto.preco)));
  cartao.append(titulo, descricao, preco);

  if (formulario) {
    const acoes = document.createElement("div");
    acoes.className = "acoes";

    const editar = criarElemento("button", "Editar");
    editar.type = "button";
    editar.className = "secundario";
    editar.addEventListener("click", () => editarProduto(produto));

    const excluir = criarElemento("button", "Excluir");
    excluir.type = "button";
    excluir.className = "excluir";
    excluir.addEventListener("click", () => excluirProduto(produto));

    acoes.append(editar, excluir);
    cartao.appendChild(acoes);
  }

  return cartao;
}

function normalizarBusca(texto) {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

function mostrarDestaques() {
  destaques.querySelectorAll("article").forEach((cartao) => cartao.remove());

  // Mantém os destaques da primeira versão quando ainda estão no catálogo.
  const favoritos = ["jiboia", "zamioculca", "cesto"];
  categorias.forEach((categoria, indice) => {
    const produto = produtos.find((p) => p.id === favoritos[indice] && p.categoria === categoria)
      || produtos.find((p) => p.categoria === categoria);
    if (produto) destaques.appendChild(criarCartao(produto));
  });
}

function mostrarProdutos() {
  if (destaques) {
    mostrarDestaques();
    return;
  }

  const termo = normalizarBusca(document.getElementById("busca").value);
  let total = 0;

  for (const categoria of categorias) {
    const secao = document.getElementById(categoria);
    secao.querySelectorAll("article").forEach((cartao) => cartao.remove());
    const titulo = secao.querySelector("h2").textContent;
    let quantidade = 0;

    for (const produto of produtos) {
      const texto = normalizarBusca(produto.nome + " " + produto.descricao + " " + titulo);
      if (produto.categoria === categoria && texto.includes(termo)) {
        secao.appendChild(criarCartao(produto));
        quantidade++;
      }
    }

    secao.hidden = quantidade === 0;
    total += quantidade;
  }

  const resultado = document.getElementById("resultado-busca");
  if (total === 0) resultado.textContent = "Nenhum produto encontrado.";
  else if (total === 1) resultado.textContent = "1 produto encontrado.";
  else resultado.textContent = total + " produtos encontrados.";
}

async function atualizarProdutos() {
  produtos = await consultar("produtos");
  mostrarProdutos();
}

// Preenche o formulário com os dados do produto escolhido.
function editarProduto(produto) {
  produtoEmEdicao = produto.id;
  document.getElementById("nome-produto").value = produto.nome;
  document.getElementById("categoria-produto").value = produto.categoria;
  document.getElementById("descricao-produto").value = produto.descricao;
  document.getElementById("preco-produto").value = produto.preco;
  document.getElementById("salvar").textContent = "Salvar alterações";
  document.getElementById("cancelar").hidden = false;
  statusProduto.textContent = "Editando: " + produto.nome;
  document.getElementById("nome-produto").focus();
}

function limparFormulario() {
  produtoEmEdicao = null;
  formulario.reset();
  document.getElementById("salvar").textContent = "Salvar produto";
  document.getElementById("cancelar").hidden = true;
}

async function salvarProduto(evento) {
  evento.preventDefault();

  const nome = document.getElementById("nome-produto").value.trim();
  const descricao = document.getElementById("descricao-produto").value.trim();
  const preco = Number(document.getElementById("preco-produto").value);
  const categoria = document.getElementById("categoria-produto").value;

  if (!nome || !descricao || !Number.isFinite(preco) || preco <= 0) {
    statusProduto.textContent = "Preencha todos os campos corretamente.";
    return;
  }

  const editando = produtoEmEdicao !== null;
  const produto = {
    id: produtoEmEdicao || ("produto-" + Date.now() + "-" + Math.random().toString(36).slice(2)),
    nome: nome,
    descricao: descricao,
    preco: preco,
    categoria: categoria
  };

  const botaoSalvar = document.getElementById("salvar");
  botaoSalvar.disabled = true;

  try {
    await gravar(["produtos"], (transacao) => {
      transacao.objectStore("produtos").put(produto);
    });
    limparFormulario();
    document.getElementById("busca").value = "";
    await atualizarProdutos();
    statusProduto.textContent = editando ? "Produto atualizado." : "Produto cadastrado.";
  } catch (erro) {
    mostrarErro(erro);
  } finally {
    botaoSalvar.disabled = false;
  }
}

async function excluirProduto(produto) {
  if (!confirm("Excluir " + produto.nome + "?")) return;

  try {
    await gravar(["produtos"], (transacao) => {
      transacao.objectStore("produtos").delete(produto.id);
    });
    if (produtoEmEdicao === produto.id) limparFormulario();
    await atualizarProdutos();
    statusProduto.textContent = "Produto excluído.";
  } catch (erro) {
    mostrarErro(erro);
  }
}

function mostrarErro(erro) {
  console.error(erro);
  const mensagem = "Não foi possível concluir a operação. Verifique se o site está aberto pelo Live Server.";
  if (statusProduto) statusProduto.textContent = mensagem;
  else destaques.appendChild(criarElemento("p", mensagem));
}

if (formulario) {
  formulario.addEventListener("submit", salvarProduto);
  document.getElementById("busca").addEventListener("input", mostrarProdutos);
  document.getElementById("cancelar").addEventListener("click", () => {
    limparFormulario();
    statusProduto.textContent = "Edição cancelada.";
  });

  document.querySelectorAll(".categorias a").forEach((link) => {
    link.addEventListener("click", () => {
      document.getElementById("busca").value = "";
      mostrarProdutos();
    });
  });
}

async function iniciar() {
  banco = await abrirBanco();
  await carregarCatalogo();
  await atualizarProdutos();

  if (formulario) {
    document.getElementById("salvar").disabled = false;
    statusProduto.textContent = "Banco de dados conectado.";
    if (location.hash) {
      const cartao = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (cartao) cartao.scrollIntoView();
    }
  }
}

iniciar().catch(mostrarErro);
