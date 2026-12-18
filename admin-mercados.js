/**
 * admin-mercados.js — Réveillon 2026/2027
 *
 * Duas telas novas no admin:
 *  1. Mercados   — cadastro dos mercados de coleta diária e estado da última coleta.
 *  2. Conferir   — conferência das ofertas uma a uma, com o recorte do encarte ao lado
 *                  do texto editável. Feita para quem não gosta de planilha.
 *
 * Usa os ajudantes do projeto: $, el, post, aviso, carregando, pronto, recarregar, A, Calc.
 */

/* ======================================================================= */
/* 1. Mercados                                                              */
/* ======================================================================= */

const FONTES_ROTULO = {
  vipcommerce: "Loja virtual (preço na hora)",
  assai_json: "Assaí — encarte em imagem",
  encarte_pdf: "Encarte em PDF na página da loja"
};

const FONTES_AJUDA = {
  vipcommerce: "Para lojas virtuais feitas na plataforma VIP Commerce. Cole o endereço da página de ofertas, por exemplo https://www.supermaxi.com.br/ofertas",
  assai_json: "Para o Assaí. Cole https://www.assai.com.br/ofertas e ponha em \"Código da loja\" o número da loja (o Assaí Uberlândia é 244).",
  encarte_pdf: "Para sites que publicam o encarte em PDF. Cole o endereço da página da loja, por exemplo https://www.martminas.com.br/loja/uberlandia-segismundo-pereira/"
};

let _mercados = [];

async function montarMercados() {
  const caixa = $("lista-mercados");
  if (!caixa) return;
  try {
    const r = await post({ acao: "admin_mercados" });
    _mercados = r.mercados || [];
  } catch (e) {
    caixa.innerHTML = "";
    caixa.appendChild(el("p", "helper-text", "Não consegui ler os mercados: " + e.message));
    return;
  }
  desenharMercados();
}

function desenharMercados() {
  const caixa = $("lista-mercados");
  caixa.innerHTML = "";
  if (!_mercados.length) {
    caixa.appendChild(el("p", "helper-text", "Nenhum mercado cadastrado ainda. Use o botão acima para cadastrar o primeiro."));
    return;
  }
  _mercados.forEach(function (m) {
    const c = el("div", "mercado-card" + (Calc.norm(m.ativo) === "nao" ? " inativo" : ""));

    const topo = el("div", "mercado-topo");
    topo.appendChild(el("h3", "", m.nome));
    const et = el("span", "etiqueta " + (Calc.norm(m.ativo) === "nao" ? "et-cinza" : "et-verde"),
      Calc.norm(m.ativo) === "nao" ? "Desligado" : "Ligado");
    topo.appendChild(et);
    c.appendChild(topo);

    const linhas = [
      ["Onde busca", FONTES_ROTULO[m.fonte] || m.fonte],
      ["Loja", m.loja || "—"],
      ["Todo dia às", m.hora_coleta || "—"]
    ];
    const dl = el("div", "mercado-dados");
    linhas.forEach(function (p) {
      const d = el("div", "mercado-dado");
      d.appendChild(el("span", "mercado-rotulo", p[0]));
      d.appendChild(el("strong", "", p[1]));
      dl.appendChild(d);
    });
    c.appendChild(dl);

    const st = el("div", "mercado-estado");
    const bolinha = el("span", "bolinha " + (m.ultimo_status === "ok" ? "b-verde"
      : m.ultimo_status === "erro" ? "b-vermelha" : "b-cinza"));
    st.appendChild(bolinha);
    st.appendChild(el("span", "", m.ultima_coleta
      ? "Última coleta: " + m.ultima_coleta + (m.ultimo_resultado ? " — " + m.ultimo_resultado : "")
      : "Ainda não coletou nenhuma vez."));
    c.appendChild(st);

    const acoes = el("div", "mercado-acoes");
    const bEd = el("button", "btn btn-secondary btn-sm", "Editar");
    bEd.type = "button";
    bEd.addEventListener("click", function () { abrirFormMercado(m); });
    acoes.appendChild(bEd);

    const bLiga = el("button", "btn btn-outline btn-sm",
      Calc.norm(m.ativo) === "nao" ? "Ligar de novo" : "Desligar");
    bLiga.type = "button";
    bLiga.addEventListener("click", function () {
      salvarMercado(Object.assign({}, m, { ativo: Calc.norm(m.ativo) === "nao" ? "Sim" : "Nao" }));
    });
    acoes.appendChild(bLiga);
    c.appendChild(acoes);

    caixa.appendChild(c);
  });
}

function abrirFormMercado(m) {
  m = m || { fonte: "vipcommerce", hora_coleta: "06:00", ativo: "Sim" };
  const f = $("form-mercado");
  f.classList.remove("hidden");
  $("mf-id").value = m.id || "";
  $("mf-nome").value = m.nome || "";
  $("mf-fonte").value = m.fonte || "vipcommerce";
  $("mf-url").value = m.url || "";
  $("mf-loja").value = m.loja || "";
  $("mf-ref").value = m.loja_ref || "";
  $("mf-hora").value = m.hora_coleta || "06:00";
  $("mf-titulo").textContent = m.id ? "Editar mercado" : "Cadastrar mercado";
  ajudaFonte();
  $("mf-nome").focus();
}

function ajudaFonte() {
  $("mf-ajuda").textContent = FONTES_AJUDA[$("mf-fonte").value] || "";
}

async function salvarMercado(m) {
  carregando("Salvando mercado...");
  try {
    await post({ acao: "admin_salvar_mercado", mercado: m });
    $("form-mercado").classList.add("hidden");
    await montarMercados();
    aviso("Mercado salvo.", "ok");
  } catch (e) {
    aviso(e.message, "erro");
  } finally {
    pronto();
  }
}

function ligarTelaMercados() {
  if (!$("btn-novo-mercado")) return;
  $("btn-novo-mercado").addEventListener("click", function () { abrirFormMercado(null); });
  $("mf-fonte").addEventListener("change", ajudaFonte);
  $("mf-cancelar").addEventListener("click", function () { $("form-mercado").classList.add("hidden"); });
  $("mf-salvar").addEventListener("click", function () {
    salvarMercado({
      id: $("mf-id").value, nome: $("mf-nome").value, fonte: $("mf-fonte").value,
      url: $("mf-url").value, loja: $("mf-loja").value, loja_ref: $("mf-ref").value,
      hora_coleta: $("mf-hora").value, ativo: "Sim"
    });
  });
}

/* ======================================================================= */
/* 2. Conferir ofertas, uma a uma                                           */
/* ======================================================================= */

const CATEGORIAS = ["Carnes", "Frutas", "Hortifruti", "Bebidas", "Laticínios", "Sobremesas", "Mercearia", "Limpeza", "Outros"];
const UNIDADES = ["kg", "g", "100g", "l", "ml", "un", "pacote", "bandeja", "caixa", "dz"];

const Conf = { fila: [], pos: 0, decisoes: {}, imagens: {} };

function montarConferencia() {
  if (!$("conf-palco")) return;
  Conf.fila = (A.d.Ofertas || []).filter(function (o) { return o.status === "pendente"; });
  Conf.pos = 0;
  Conf.decisoes = {};
  desenharConferencia();
}

function ofertaAtual() { return Conf.fila[Conf.pos]; }

function desenharConferencia() {
  const palco = $("conf-palco");
  palco.innerHTML = "";
  const o = ofertaAtual();

  $("conf-progresso").textContent = Conf.fila.length
    ? "Oferta " + (Conf.pos + 1) + " de " + Conf.fila.length
    : "";

  if (!o) {
    const fim = el("div", "conf-fim");
    fim.appendChild(el("p", "", Conf.fila.length
      ? "Acabou. Confira as decisões e grave."
      : "Nenhuma oferta esperando conferência."));
    if (Object.keys(Conf.decisoes).length) {
      const b = el("button", "btn btn-success", "Gravar " + Object.keys(Conf.decisoes).length + " decisão(ões)");
      b.type = "button";
      b.addEventListener("click", gravarDecisoes);
      fim.appendChild(b);
    }
    palco.appendChild(fim);
    return;
  }

  const cartao = el("div", "conf-cartao");

  /* --- esquerda: o pedaço do encarte --- */
  const ladoImg = el("div", "conf-imagem");
  const moldura = el("div", "conf-moldura");
  moldura.id = "conf-moldura";
  moldura.appendChild(el("span", "conf-semimagem", "carregando imagem..."));
  ladoImg.appendChild(moldura);
  const verTudo = el("button", "btn btn-outline btn-sm", "Ver o encarte inteiro");
  verTudo.type = "button";
  verTudo.addEventListener("click", function () { abrirEncarteInteiro(o); });
  ladoImg.appendChild(verTudo);
  cartao.appendChild(ladoImg);

  /* --- direita: o texto para corrigir --- */
  const ladoTxt = el("div", "conf-campos");

  ladoTxt.appendChild(campoTexto("Produto", "c-produto", o.produto_texto || "", true));
  ladoTxt.appendChild(campoTexto("Marca ou variedade", "c-marca", o.marca_variedade || ""));
  ladoTxt.appendChild(campoSelect("Categoria", "c-categoria", CATEGORIAS, o.categoria || "Outros"));

  const dupla = el("div", "conf-dupla");
  dupla.appendChild(campoTexto("Preço (R$)", "c-preco", o.preco || "", true));
  dupla.appendChild(campoSelect("Por", "c-unidade", UNIDADES, o.unidade || "un"));
  ladoTxt.appendChild(dupla);

  if (Calc.num(o.preco_antes) > 0) {
    ladoTxt.appendChild(el("p", "conf-antes", "No encarte aparece como: de R$ "
      + Calc.fmtReais(Calc.num(o.preco_antes)) + " por R$ " + Calc.fmtReais(Calc.num(o.preco))));
  }

  const promo = el("label", "conf-promo");
  const chk = el("input");
  chk.type = "checkbox";
  chk.id = "c-promo";
  chk.checked = Calc.norm(o.promocao) !== "nao";
  promo.appendChild(chk);
  promo.appendChild(el("span", "", "Isto é preço de promoção"));
  ladoTxt.appendChild(promo);

  const prodSel = el("div", "conf-campo");
  prodSel.appendChild(el("label", "conf-rotulo", "Item do nosso cardápio"));
  const sel = el("select", "text-input");
  sel.id = "c-produto-id";
  const vazio = el("option", "", "— não é nenhum —");
  vazio.value = "";
  sel.appendChild(vazio);
  (A.d.Produtos || []).forEach(function (p) {
    const op = el("option", "", p.nome);
    op.value = p.id;
    if (p.id === o.produto_id) op.selected = true;
    sel.appendChild(op);
  });
  prodSel.appendChild(sel);
  ladoTxt.appendChild(prodSel);

  const fonte = el("p", "conf-fonte", (o.mercado || "mercado não informado")
    + (o.valido_ate ? " · vale até " + Calc.dataBR(o.valido_ate) : "")
    + (o.origem === "coleta" ? " · coletado do site" : " · lido de encarte"));
  ladoTxt.appendChild(fonte);

  cartao.appendChild(ladoTxt);
  palco.appendChild(cartao);

  /* --- botões grandes --- */
  const bar = el("div", "conf-botoes");
  const bOk = el("button", "btn btn-success btn-grande", "Aprovar");
  bOk.type = "button";
  bOk.addEventListener("click", function () { decidir("aprovada"); });
  const bNao = el("button", "btn btn-perigo btn-grande", "Rejeitar");
  bNao.type = "button";
  bNao.addEventListener("click", function () { decidir("rejeitada"); });
  const bPula = el("button", "btn btn-outline btn-grande", "Deixar para depois");
  bPula.type = "button";
  bPula.addEventListener("click", function () { andar(1); });
  bar.appendChild(bOk);
  bar.appendChild(bNao);
  bar.appendChild(bPula);
  palco.appendChild(bar);

  mostrarRecorte(o);
}

function campoTexto(rotulo, id, valor, forte) {
  const c = el("div", "conf-campo");
  c.appendChild(el("label", "conf-rotulo", rotulo));
  const i = el("input", "text-input" + (forte ? " conf-forte" : ""));
  i.type = "text";
  i.id = id;
  i.value = valor;
  c.appendChild(i);
  return c;
}

function campoSelect(rotulo, id, opcoes, valor) {
  const c = el("div", "conf-campo");
  c.appendChild(el("label", "conf-rotulo", rotulo));
  const s = el("select", "text-input");
  s.id = id;
  opcoes.forEach(function (v) {
    const o = el("option", "", v);
    o.value = v;
    if (Calc.norm(v) === Calc.norm(valor)) o.selected = true;
    s.appendChild(o);
  });
  c.appendChild(s);
  return c;
}

/** Mostra só o pedaço do encarte onde a oferta aparece (campo "caixa"). */
async function mostrarRecorte(o) {
  const moldura = $("conf-moldura");
  if (!moldura) return;
  if (!o.encarte_id) {
    moldura.innerHTML = "";
    moldura.appendChild(el("span", "conf-semimagem", "Preço coletado do site, sem imagem de encarte."));
    return;
  }
  let img = Conf.imagens[o.encarte_id];
  if (!img) {
    try {
      const r = await post({ acao: "admin_arquivo", id: o.encarte_id, tamanho: "inteiro" });
      img = "data:" + r.mime + ";base64," + r.base64;
      Conf.imagens[o.encarte_id] = img;
    } catch (e) {
      moldura.innerHTML = "";
      moldura.appendChild(el("span", "conf-semimagem", "Não consegui carregar a imagem."));
      return;
    }
  }
  if (ofertaAtual() !== o) return;   // o admin já passou para a próxima
  moldura.innerHTML = "";
  if (img.indexOf("data:application/pdf") === 0) {
    moldura.appendChild(el("span", "conf-semimagem", "O encarte é um PDF. Use \"Ver o encarte inteiro\"."));
    return;
  }
  const caixa = String(o.caixa || "").split(",").map(Number);
  const e = el("img", "conf-recorte");
  e.src = img;
  e.alt = "Pedaço do encarte com esta oferta";
  if (caixa.length === 5 && caixa.every(function (n) { return !isNaN(n); })) {
    // caixa = pagina,x0,y0,x1,y1 em %  ->  amplia a moldura naquele pedaço
    const larg = Math.max(caixa[3] - caixa[1], 1), alt = Math.max(caixa[4] - caixa[2], 1);
    const zoom = Math.min(100 / larg, 100 / alt, 6);
    e.style.width = (100 * zoom) + "%";
    e.style.marginLeft = (-caixa[1] * zoom) + "%";
    e.style.marginTop = (-caixa[2] * zoom) + "%";
    moldura.classList.add("tem-recorte");
  } else {
    e.style.width = "100%";
    moldura.classList.remove("tem-recorte");
  }
  moldura.appendChild(e);
}

function abrirEncarteInteiro(o) {
  if (!o.encarte_id) return aviso("Esta oferta não veio de encarte.", "info");
  if (typeof verEncarte === "function") return verEncarte(o.encarte_id);
  const img = Conf.imagens[o.encarte_id];
  if (!img) return aviso("Imagem ainda não carregou.", "info");
  const w = window.open("");
  if (w) w.document.write('<img src="' + img + '" style="max-width:100%">');
}

function decidir(status) {
  const o = ofertaAtual();
  if (!o) return;
  const num = function (v) { return String(v || "").replace(",", "."); };
  Conf.decisoes[o.id] = {
    id: o.id,
    status: status,
    produto_texto: $("c-produto").value.trim(),
    marca_variedade: $("c-marca").value.trim(),
    categoria: $("c-categoria").value,
    preco: num($("c-preco").value),
    unidade: $("c-unidade").value,
    promocao: $("c-promo").checked ? "Sim" : "Nao",
    produto_id: $("c-produto-id").value
  };
  andar(1);
}

function andar(n) {
  Conf.pos = Math.max(0, Math.min(Conf.fila.length, Conf.pos + n));
  desenharConferencia();
}

async function gravarDecisoes() {
  const itens = Object.keys(Conf.decisoes).map(function (k) { return Conf.decisoes[k]; });
  if (!itens.length) return aviso("Nenhuma decisão para gravar.", "info");
  carregando("Gravando " + itens.length + " decisão(ões)...");
  try {
    await post({ acao: "admin_validar_ofertas", itens: itens });
    Conf.decisoes = {};
    await recarregar();
    aviso("Pronto, decisões gravadas.", "ok");
  } catch (e) {
    aviso(e.message, "erro");
  } finally {
    pronto();
  }
}

function ligarTelaConferencia() {
  if (!$("conf-voltar")) return;
  $("conf-voltar").addEventListener("click", function () { andar(-1); });
  $("conf-gravar").addEventListener("click", gravarDecisoes);
}

/* ======================================================================= */

function montarMercadosEConferencia() {
  ligarTelaMercados();
  ligarTelaConferencia();
  montarConferencia();
  montarMercados();
}
