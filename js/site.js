"use strict";

function normalizarBusca(texto) {
  return texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("pt-BR").trim();
}

const filtro = document.querySelector("#filtro-catalogo");

if (filtro) {
  const busca = document.querySelector("#busca");
  const resultado = document.querySelector("#resultado-busca");
  const linksCategorias = [...document.querySelectorAll('nav[aria-label="Categorias"] a')];
  const categorias = linksCategorias.map((link) => {
    const secao = document.getElementById(link.hash.slice(1));
    const produtos = [...secao.querySelectorAll("article")].map((cartao) => ({
      cartao,
      texto: normalizarBusca(cartao.textContent),
    }));

    return { secao, produtos };
  });

  function filtrarProdutos() {
    const termo = normalizarBusca(busca.value);
    let total = 0;

    for (const { secao, produtos } of categorias) {
      const encontrados = produtos.filter(({ cartao, texto }) => {
        const corresponde = texto.includes(termo);
        cartao.hidden = !corresponde;
        return corresponde;
      });

      secao.hidden = encontrados.length === 0;
      total += encontrados.length;
    }

    resultado.textContent = total === 0 ? "Nenhum produto encontrado."
      : total === 1 ? "1 produto encontrado." : `${total} produtos encontrados.`;
  }

  busca.addEventListener("input", filtrarProdutos);

  for (const link of linksCategorias) {
    link.addEventListener("click", () => {
      if (busca.value) {
        busca.value = "";
        filtrarProdutos();
      }
    });
  }

  filtrarProdutos();
  filtro.hidden = false;
}

const formulario = document.querySelector("#form-contato");

if (formulario) {
  const statusContato = document.querySelector("#status-contato");
  const campos = [
    {
      nome: "nome",
      validar: (campo) => campo.value.trim().length < 2 ? "Informe seu nome (mínimo de 2 caracteres)." : "",
    },
    {
      nome: "email",
      validar: (campo) => {
        if (campo.validity.valueMissing) return "Informe seu e-mail.";
        return campo.validity.typeMismatch ? "Informe um e-mail válido." : "";
      },
    },
    {
      nome: "telefone",
      validar: (campo) => {
        const telefone = campo.value.trim();
        if (!telefone) return "";
        const digitos = telefone.replace(/\D/g, "");
        const nacional = /^\d{10,11}$/.test(digitos);
        const internacional = /^\+55/.test(telefone) && /^55\d{10,11}$/.test(digitos);
        return /^[+\d()\s-]+$/.test(telefone) && (telefone.startsWith("+") ? internacional : nacional)
          ? "" : "Informe DDD e número (10 ou 11 dígitos). Ex.: (48) 99999-9999.";
      },
    },
    {
      nome: "mensagem",
      validar: (campo) => campo.value.trim().length < 10 ? "Escreva uma mensagem com pelo menos 10 caracteres." : "",
    },
  ].map(({ nome, validar }) => ({
    campo: formulario.elements.namedItem(nome),
    erro: document.getElementById(`erro-${nome}`),
    validar,
  }));

  function mostrarErro({ campo, erro }, mensagem) {
    erro.textContent = mensagem;
    if (mensagem) campo.setAttribute("aria-invalid", "true");
    else campo.removeAttribute("aria-invalid");
  }

  for (const item of campos) {
    item.campo.addEventListener("blur", () => mostrarErro(item, item.validar(item.campo)));
    item.campo.addEventListener("input", () => {
      statusContato.textContent = "";
      if (item.campo.hasAttribute("aria-invalid")) mostrarErro(item, item.validar(item.campo));
    });
  }

  formulario.addEventListener("submit", (evento) => {
    evento.preventDefault();
    let primeiroInvalido;

    for (const item of campos) {
      const mensagem = item.validar(item.campo);
      mostrarErro(item, mensagem);
      if (mensagem && !primeiroInvalido) primeiroInvalido = item.campo;
    }

    if (primeiroInvalido) {
      statusContato.textContent = "Revise os campos indicados.";
      primeiroInvalido.focus();
      return;
    }

    statusContato.textContent = "Mensagem validada.";
  });

  formulario.addEventListener("reset", () => {
    for (const item of campos) mostrarErro(item, "");
    statusContato.textContent = "Formulário limpo.";
  });

  formulario.noValidate = true;
  formulario.querySelector('[type="submit"]').disabled = false;
}
