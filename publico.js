/**
 * publico.js — formulário público do Réveillon 2026/2027
 */
const CHAVE_CODIGOS = "reveillon_codigos";
const CHAVE_RASCUNHO = "reveillon_rascunho";
const TOTAL_PASSOS = 4;
const TIPOS = [
  { id: "adulto", nome: "Adulto (a partir de 12 anos)" },
  { id: "crianca", nome: "Criança (3 a 11 anos)" },
  { id: "bebe", nome: "Bebê (até 2 anos)" }
];

const st = {
  dados: null,
  passo: 1,
  editando: null,
  f: novoFormulario(),
  ultimoResultado: null,
  tempCategoriasNovas: []
};

function novoFormulario(grupo) {
  return { nome: "", tipo: "adulto", grupo_sugerido: grupo || "", telefone: "", eventos: [], itens: [], outros: {}, restricoes: "", observacoes: "", senha: "" };
}

function codigosSalvos() {
  try { return JSON.parse(localStorage.getItem(CHAVE_CODIGOS) || "{}"); } catch (_) { return {}; }
}
function guardarCodigo(id, codigo) {
  const c = codigosSalvos(); c[id] = codigo;
  try { localStorage.setItem(CHAVE_CODIGOS, JSON.stringify(c)); } catch (_) {}
}
function salvarRascunho() {
  try { sessionStorage.setItem(CHAVE_RASCUNHO, JSON.stringify({ f: st.f, passo: st.passo, editando: st.editando, tempCats: st.tempCategoriasNovas })); } catch (_) {}
}

/* ---------------- navegação ---------------- */
function ir(tela, empilhar) {
  document.querySelectorAll(".screen").forEach(function (s) { s.classList.toggle("hidden", s.id !== tela); });
  if (empilhar !== false) history.pushState({ tela: tela, passo: st.passo }, "", "#" + tela.replace("tela-", ""));
  window.scrollTo({ top: 0 });
}
window.addEventListener("popstate", function (e) {
  const s = e.state || { tela: "tela-inicio" };
  if (s.tela === "tela-form" && s.passo) { st.passo = s.passo; mostrarPasso(); }
  ir(s.tela, false);
});

/* ---------------- carga ---------------- */
async function carregar() {
  esconderAviso();
  carregando("Carregando...");
  try {
    st.dados = await apiGet({ acao: "publico" });
    montarInicio();
    return true;
  } catch (e) {
    aviso(e.message, "error", carregar);
    return false;
  } finally { pronto(); }
}

function eventoPorId(id) { return (st.dados.eventos || []).filter(function (e) { return e.id === id; })[0]; }

function montarInicio() {
  const cfg = st.dados.config || {};
  if (cfg.titulo) document.title = cfg.titulo + " — Inscrição e cardápio";
  const av = $("aviso-publico");
  av.textContent = cfg.aviso_publico || "";
  av.classList.toggle("hidden", !cfg.aviso_publico);
  const box = $("lista-eventos"); box.innerHTML = "";
  st.dados.eventos.forEach(function (ev) {
    const c = el("div", "sub-card");
    c.appendChild(el("strong", "", ev.nome));
    c.appendChild(el("span", "evento-data", Calc.dataBR(ev.data) + (ev.horario ? " às " + ev.horario : "") + (ev.local ? " — " + ev.local : "")));
    const n = st.dados.participantes.filter(function (p) { return Calc.lista(p.eventos).indexOf(ev.id) !== -1; }).length;
    c.appendChild(el("span", "evento-data", n + " inscrito(s)"));
    box.appendChild(c);
  });
  $("info-corte").textContent = cfg.proximo_corte
    ? "Próximo fechamento de lista e compras: " + Calc.dataBR(cfg.proximo_corte) + ". Quem entrar depois entra numa rodada nova de compras."
    : "";
  const btnInscrever = $("btn-inscrever");
  if (btnInscrever) {
    btnInscrever.disabled = !cfg.inscricoes_abertas;
    if (!cfg.inscricoes_abertas) {
      const tit = btnInscrever.querySelector(".acao-titulo");
      if (tit) tit.textContent = "Inscrições fechadas";
    }
  }
  const btnEncarte = $("btn-encarte");
  if (btnEncarte) btnEncarte.classList.toggle("hidden", !cfg.encartes_abertos);
  const dl = $("lista-grupos"); dl.innerHTML = "";
  (st.dados.grupos || []).forEach(function (g) { const o = el("option"); o.value = g.nome; dl.appendChild(o); });
}

/* ---------------- formulário ---------------- */
function abrirFormulario(f, editando) {
  st.f = f; st.editando = editando || null; st.passo = 1;
  st.tempCategoriasNovas = [];
  $("form-quem").textContent = editando ? "Editando: " + f.nome : "Nova inscrição";
  preencherCampos();
  mostrarPasso();
  ir("tela-form");
}

function preencherCampos() {
  $("f-nome").value = st.f.nome;
  $("f-grupo").value = st.f.grupo_sugerido || "";
  $("f-telefone").value = st.f.telefone || "";
  $("f-restricoes").value = st.f.restricoes || "";
  $("f-obs").value = st.f.observacoes || "";
  $("f-senha").value = st.f.senha || "";
  const tipo = $("f-tipo"); tipo.innerHTML = "";
  TIPOS.forEach(function (t) { tipo.appendChild(cartaoEscolha("radio", "tipo", t.id, t.nome, st.f.tipo === t.id, function () { st.f.tipo = t.id; salvarRascunho(); })); });
  const evs = $("f-eventos"); evs.innerHTML = "";
  st.dados.eventos.forEach(function (ev) {
    evs.appendChild(cartaoEscolha("checkbox", "evento", ev.id, ev.nome + " — " + Calc.dataBR(ev.data), st.f.eventos.indexOf(ev.id) !== -1, function (marcado) {
      alternar(st.f.eventos, ev.id, marcado); salvarRascunho();
    }));
  });
}

function cartaoEscolha(tipo, nome, valor, rotulo, marcado, aoMudar) {
  const lab = el("label", "checkbox-card" + (tipo === "radio" ? " radio-card" : ""));
  const inp = el("input"); inp.type = tipo; inp.name = nome; inp.value = valor; inp.checked = !!marcado;
  inp.addEventListener("change", function () { aoMudar(inp.checked); });
  lab.appendChild(inp);
  lab.appendChild(el("span", "checkbox-box"));
  lab.appendChild(el("span", "checkbox-label", rotulo));
  return lab;
}

function alternar(arr, v, incluir) {
  const i = arr.indexOf(v);
  if (incluir && i === -1) arr.push(v);
  if (!incluir && i !== -1) arr.splice(i, 1);
}

function montarCardapio() {
  const box = $("f-cardapio"); box.innerHTML = "";
  const escolhidos = st.f.eventos;
  const linhas = st.dados.cardapio.filter(function (r) {
    return escolhidos.some(function (ev) { return Calc.valeNoEvento(r, ev); });
  });

  const categoriasCardapioOficiais = [];
  Calc.arvore(linhas).forEach(function (cat) {
    categoriasCardapioOficiais.push(cat.nome);
    const det = el("details", "categoria");
    const sum = el("summary");
    sum.appendChild(el("span", "", cat.nome));
    const cont = el("span", "contador");
    sum.appendChild(cont);
    det.appendChild(sum);
    const corpo = el("div", "categoria-corpo");
    const todasFolhas = cat.itens.concat.apply(cat.itens, cat.subs.map(function (s) { return s.itens; }));
    
    function atualizarContador() {
      const n = todasFolhas.filter(function (f) { return !Calc.sim(f.todos) && st.f.itens.indexOf(f.id) !== -1; }).length;
      const qtdOutros = (st.f.outros[cat.nome] || "").split(";").map(function (x) { return x.trim(); }).filter(function (x) { return x && !ehSugestao(x); }).length;
      const totalCat = n + qtdOutros;
      cont.textContent = totalCat ? totalCat + " marcado(s)" : "";
    }

    const garantidos = todasFolhas.filter(function (f) { return Calc.sim(f.todos); });
    if (garantidos.length) {
      const p = el("p", "helper-text");
      p.appendChild(el("span", "", "Para todos: "));
      garantidos.forEach(function (g) { p.appendChild(el("span", "tag-todos", rotuloItem(g))); });
      corpo.appendChild(p);
    }

    function grade(itens) {
      const g = el("div", "options-grid");
      itens.filter(function (f) { return !Calc.sim(f.todos); }).forEach(function (f) {
        g.appendChild(cartaoEscolha("checkbox", "item", f.id, rotuloItem(f), st.f.itens.indexOf(f.id) !== -1, function (m) {
          alternar(st.f.itens, f.id, m); atualizarContador(); salvarRascunho();
        }));
      });
      return g;
    }
    if (cat.itens.some(function (f) { return !Calc.sim(f.todos); })) corpo.appendChild(grade(cat.itens));
    cat.subs.forEach(function (s) {
      if (!s.itens.some(function (f) { return !Calc.sim(f.todos); })) return;
      corpo.appendChild(el("h3", "sub-titulo", s.nome));
      corpo.appendChild(grade(s.itens));
    });

    // Seção add-outro por categoria
    const secOutros = el("div", "mt-sm");
    secOutros.appendChild(el("label", "field-label", "Outro em " + cat.nome + " (opcional)"));
    
    const addRow = el("div", "add-outro");
    const inpOutro = el("input", "text-input"); inpOutro.maxLength = 200; inpOutro.placeholder = "Ex.: melão";
    const btnAdd = el("button", "btn btn-outline", "+ Quero este"); btnAdd.type = "button";
    const btnSug = botaoSugerir();
    
    const chipsDiv = el("div", "chips mt-sm");
    
    function renderizarChips() {
      chipsDiv.innerHTML = "";
      const listaStr = st.f.outros[cat.nome] || "";
      const itensArr = listaStr ? listaStr.split("; ").filter(Boolean) : [];
      itensArr.forEach(function (itemTexto) {
        const chip = chipLivre(itemTexto);
        const btnX = el("button", "chip-x", "×"); btnX.type = "button";
        btnX.setAttribute("aria-label", "Remover " + semMarca(itemTexto));
        btnX.addEventListener("click", function () {
          const arr = (st.f.outros[cat.nome] || "").split("; ").filter(Boolean);
          const idx = arr.findIndex(function (x) { return Calc.norm(x) === Calc.norm(itemTexto); });
          if (idx !== -1) arr.splice(idx, 1);
          st.f.outros[cat.nome] = arr.join("; ");
          renderizarChips();
          atualizarContador();
          salvarRascunho();
        });
        chip.appendChild(btnX);
        chipsDiv.appendChild(chip);
      });
    }

    function adicionarItemOutro(sugestao) {
      const val = inpOutro.value.trim().replace(/\s+/g, " ").replace(/^\?+/, "");
      if (!val) return;
      const arr = (st.f.outros[cat.nome] || "").split("; ").filter(Boolean);
      const idx = arr.findIndex(function (x) { return Calc.norm(semMarca(x)) === Calc.norm(val); });
      if (idx !== -1) arr.splice(idx, 1);  // o mesmo item muda de "quero" para "sugestão" e vice-versa
      {
        arr.push((sugestao === true ? "?" : "") + val);
        st.f.outros[cat.nome] = arr.join("; ");
        renderizarChips();
        atualizarContador();
        salvarRascunho();
      }
      inpOutro.value = "";
    }

    btnAdd.addEventListener("click", function () { adicionarItemOutro(false); });
    btnSug.addEventListener("click", function () { adicionarItemOutro(true); });
    inpOutro.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); adicionarItemOutro(false); }
    });

    addRow.appendChild(inpOutro);
    addRow.appendChild(btnAdd);
    secOutros.appendChild(addRow);
    secOutros.appendChild(btnSug);
    secOutros.appendChild(chipsDiv);
    secOutros.appendChild(el("p", "helper-text mt-sm", "Não achou? Escreva e toque em \"Quero este\" se você vai comer ou beber. Se é só uma ideia para o cardápio, toque em \"Só sugerir\". Nomes parecidos são juntados sozinhos."));
    
    corpo.appendChild(secOutros);
    det.appendChild(corpo);
    renderizarChips();
    atualizarContador();
    box.appendChild(det);
  });

  // Tratar chaves de outros que são categorias novas criadas pelo usuário
  const chavesOutros = Object.keys(st.f.outros || {});
  chavesOutros.forEach(function (k) {
    const eOficial = categoriasCardapioOficiais.some(function (catNome) { return Calc.norm(catNome) === Calc.norm(k); });
    if (!eOficial && st.f.outros[k]) {
      if (!st.tempCategoriasNovas.some(function (c) { return Calc.norm(c.nome) === Calc.norm(k); })) {
        st.tempCategoriasNovas.push({ nome: k, itens: st.f.outros[k] });
      }
    }
  });

  renderizarCategoriasCriadas();

  if (!box.children.length && !st.tempCategoriasNovas.length) {
    box.appendChild(el("p", "helper-text", "O cardápio ainda não foi montado pelo organizador."));
  }
}

/* Itens livres: "texto" = a pessoa quer comer/beber; "?texto" = só sugestão para o cardápio. */
function ehSugestao(t) { return String(t).charAt(0) === "?"; }
function semMarca(t) { return String(t).replace(/^\?/, ""); }
function rotuloLivre(t) { return ehSugestao(t) ? semMarca(t) + " (sugestão)" : t; }
function chipLivre(t) { const c = el("span", "chip" + (ehSugestao(t) ? " chip-sugestao" : ""), rotuloLivre(t)); return c; }
function botaoSugerir() { const b = el("button", "btn btn-link btn-sugerir", "Só sugerir para o cardápio"); b.type = "button"; return b; }

function renderizarCategoriasCriadas() {
  const container = $("f-categorias-criadas");
  if (!container) return;
  container.innerHTML = "";
  st.tempCategoriasNovas.forEach(function (cat) {
    const cardCat = el("div", "sub-card mt-sm");
    const header = el("div", "", "Categoria: " + cat.nome);
    header.style.fontWeight = "600";
    cardCat.appendChild(header);

    const chipsDiv = el("div", "chips mt-sm");
    const itensArr = (cat.itens || "").split("; ").filter(Boolean);
    itensArr.forEach(function (itemTexto) {
      const chip = chipLivre(itemTexto);
      const btnX = el("button", "chip-x", "×"); btnX.type = "button";
      btnX.setAttribute("aria-label", "Remover " + itemTexto);
      btnX.addEventListener("click", function () {
        const arr = (cat.itens || "").split("; ").filter(Boolean);
        const idx = arr.findIndex(function (x) { return Calc.norm(x) === Calc.norm(itemTexto); });
        if (idx !== -1) arr.splice(idx, 1);
        cat.itens = arr.join("; ");
        st.f.outros[cat.nome] = cat.itens;
        if (!cat.itens) {
          st.tempCategoriasNovas = st.tempCategoriasNovas.filter(function (c) { return Calc.norm(c.nome) !== Calc.norm(cat.nome); });
          delete st.f.outros[cat.nome];
        }
        renderizarCategoriasCriadas();
        salvarRascunho();
      });
      chip.appendChild(btnX);
      chipsDiv.appendChild(chip);
    });
    cardCat.appendChild(chipsDiv);
    container.appendChild(cardCat);
  });
}

// Configurar interações da seção de nova categoria no passo 3
document.addEventListener("DOMContentLoaded", function () {
  const btnCriarCat = $("btn-criar-categoria");
  const btnAddCatItem = $("btn-add-nova-cat");
  const inputCatNome = $("f-nova-cat-nome");
  const inputCatItem = $("f-nova-cat-input");
  const chipsCatDiv = $("f-nova-cat-chips");

  let itensTempNovaCat = [];

  function renderChipsTemp() {
    if (!chipsCatDiv) return;
    chipsCatDiv.innerHTML = "";
    itensTempNovaCat.forEach(function (txt) {
      const chip = chipLivre(txt);
      const btnX = el("button", "chip-x", "×"); btnX.type = "button";
      btnX.setAttribute("aria-label", "Remover " + txt);
      btnX.addEventListener("click", function () {
        itensTempNovaCat = itensTempNovaCat.filter(function (x) { return Calc.norm(x) !== Calc.norm(txt); });
        renderChipsTemp();
      });
      chip.appendChild(btnX);
      chipsCatDiv.appendChild(chip);
    });
  }

  function addItemTemp(sugestao) {
    if (!inputCatItem) return;
    const val = inputCatItem.value.trim().replace(/\s+/g, " ").replace(/^\?+/, "");
    if (!val) return;
    itensTempNovaCat = itensTempNovaCat.filter(function (x) { return Calc.norm(semMarca(x)) !== Calc.norm(val); });
    itensTempNovaCat.push((sugestao === true ? "?" : "") + val);
    renderChipsTemp();
    inputCatItem.value = "";
  }

  if (btnAddCatItem) {
    btnAddCatItem.addEventListener("click", function () { addItemTemp(false); });
    const btnSugCat = botaoSugerir();
    btnAddCatItem.parentNode.parentNode.insertBefore(btnSugCat, btnAddCatItem.parentNode.nextSibling);
    btnSugCat.addEventListener("click", function () { addItemTemp(true); });
  }
  if (inputCatItem) {
    inputCatItem.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); addItemTemp(false); }
    });
  }

  // ao avançar de passo, o que ficou digitado e não confirmado entra sozinho
  window.confirmarCategoriaPendente = function () {
    if (!inputCatNome || !inputCatNome.value.trim()) return;
    if (inputCatItem && inputCatItem.value.trim()) addItemTemp(false);
    if (itensTempNovaCat.length && btnCriarCat) btnCriarCat.click();
  };

  if (btnCriarCat) {
    btnCriarCat.addEventListener("click", function () {
      if (!inputCatNome) return;
      const nomeCat = inputCatNome.value.trim().replace(/\s+/g, " ");
      if (!nomeCat) return aviso("Digite o nome da categoria nova.", "error");
      if (!itensTempNovaCat.length) return aviso("Adicione pelo menos um item na categoria nova.", "error");

      // Verificar se já existe categoria com esse nome (norm)
      let catExistente = st.tempCategoriasNovas.find(function (c) { return Calc.norm(c.nome) === Calc.norm(nomeCat); });
      if (catExistente) {
        const arr = catExistente.itens.split("; ").filter(Boolean);
        itensTempNovaCat.forEach(function (it) {
          if (!arr.some(function (x) { return Calc.norm(x) === Calc.norm(it); })) arr.push(it);
        });
        catExistente.itens = arr.join("; ");
        st.f.outros[catExistente.nome] = catExistente.itens;
      } else {
        const novaStr = itensTempNovaCat.join("; ");
        st.tempCategoriasNovas.push({ nome: nomeCat, itens: novaStr });
        st.f.outros[nomeCat] = novaStr;
      }

      inputCatNome.value = "";
      itensTempNovaCat = [];
      renderChipsTemp();
      renderizarCategoriasCriadas();
      salvarRascunho();
    });
  }

  const btnToggleSenha = $("btn-toggle-senha");
  const inputSenha = $("f-senha");
  if (btnToggleSenha && inputSenha) {
    btnToggleSenha.addEventListener("click", function () {
      const tipoAtual = inputSenha.type;
      inputSenha.type = tipoAtual === "password" ? "text" : "password";
      btnToggleSenha.textContent = tipoAtual === "password" ? "Ocultar" : "Ver";
    });
  }
});

function rotuloItem(f) {
  let t = f.item + (f.variedade ? " — " + f.variedade : "");
  const e = Calc.norm(f.evento);
  if (e && e !== "ambos" && e !== "todos" && st.f.eventos.length > 1) {
    const ev = eventoPorId(e); if (ev) t += " (só " + ev.nome.replace(/^R[ée]veillon\s*/i, "").toLowerCase() + ")";
  }
  return t;
}

function lerCampos() {
  // itens digitados sem apertar "+ Adicionar" não se perdem
  document.querySelectorAll(".add-outro").forEach(function (box) {
    const i = box.querySelector("input"), b = box.querySelector("button");
    if (i && b && i.value.trim() && box.offsetParent !== null) b.click();
  });
  if (typeof window.confirmarCategoriaPendente === "function") window.confirmarCategoriaPendente();
  st.f.nome = $("f-nome").value.trim().replace(/\s+/g, " ");
  st.f.grupo_sugerido = $("f-grupo").value.trim();
  st.f.telefone = $("f-telefone").value.trim();
  st.f.restricoes = $("f-restricoes").value.trim();
  st.f.observacoes = $("f-obs").value.trim();
  const s = $("f-senha");
  if (s) st.f.senha = s.value.trim();
}

function validarPasso() {
  lerCampos();
  if (st.passo === 1) {
    if (st.f.nome.length < 2) return "Digite o nome (pelo menos 2 letras).";
    if (!st.editando) {
      const igual = st.dados.participantes.filter(function (p) { return Calc.norm(p.nome) === Calc.norm(st.f.nome); })[0];
      if (igual) return "\"" + igual.nome + "\" já está inscrito(a). Para mudar, use \"Editar minha inscrição\" no início.";
    }
  }
  if (st.passo === 2 && !st.f.eventos.length) return "Marque pelo menos um evento.";
  if (st.passo === 4 && st.f.senha && st.f.senha.length < 4) {
    return "A senha deve ter no mínimo 4 letras ou números.";
  }
  return "";
}

function mostrarPasso() {
  document.querySelectorAll(".passo").forEach(function (p) { p.classList.toggle("hidden", Number(p.dataset.passo) !== st.passo); });
  $("progresso-texto").textContent = "Passo " + st.passo + " de " + TOTAL_PASSOS;
  $("progresso-barra").style.width = (st.passo / TOTAL_PASSOS * 100) + "%";
  $("btn-anterior").classList.toggle("hidden", st.passo === 1);
  $("btn-proximo").classList.toggle("hidden", st.passo === TOTAL_PASSOS);
  $("btn-salvar").classList.toggle("hidden", st.passo !== TOTAL_PASSOS);
  if (st.passo === 3) montarCardapio();
  if (st.passo === 4) montarRevisao();
}

function montarRevisao() {
  const box = $("f-revisao"); box.innerHTML = "";
  function linha(titulo, valor, passo) {
    const it = el("div", "review-item");
    const cab = el("div", "review-item-header");
    cab.appendChild(el("span", "review-item-title", titulo));
    const b = el("button", "btn-link", "Alterar"); b.type = "button";
    b.addEventListener("click", function () { st.passo = passo; mostrarPasso(); });
    cab.appendChild(b);
    it.appendChild(cab);
    it.appendChild(el("div", "review-item-value", valor || "—"));
    box.appendChild(it);
  }
  const tipo = TIPOS.filter(function (t) { return t.id === st.f.tipo; })[0];
  linha("Nome", st.f.nome + " (" + (tipo ? tipo.nome : "") + ")" + (st.f.grupo_sugerido ? " — " + st.f.grupo_sugerido : ""), 1);
  linha("Eventos", st.f.eventos.map(function (id) { const e = eventoPorId(id); return e ? e.nome : id; }).join(" e "), 2);
  const porId = {}; st.dados.cardapio.forEach(function (r) { porId[r.id] = r; });
  const nomes = st.f.itens.filter(function (id) { return porId[id]; }).map(function (id) { return porId[id].item + (porId[id].variedade ? " " + porId[id].variedade : ""); });
  const quer = [], sugere = [];
  Object.keys(st.f.outros).forEach(function (k) {
    (st.f.outros[k] || "").split(";").map(function (x) { return x.trim(); }).filter(Boolean).forEach(function (t) {
      (ehSugestao(t) ? sugere : quer).push(semMarca(t) + " (" + k + ")");
    });
  });
  linha("Escolhas do cardápio", nomes.concat(quer).join(", ") || "Nenhuma", 3);
  if (sugere.length) linha("Sugestões para o cardápio", sugere.join(", "), 3);
}

async function salvar() {
  lerCampos();
  const erroVal = validarPasso();
  if (erroVal) return aviso(erroVal, "error");

  const btn = $("btn-salvar"); btn.disabled = true;
  carregando("Salvando...");
  try {
    const dados = Object.assign({}, st.f); delete dados.senha;  // a senha vai em chamada própria, nunca junto dos dados
    const corpo = { acao: "inscrever", dados: dados };
    if (st.editando) { corpo.id = st.editando.id; corpo.codigo = st.editando.codigo; }
    const r = await apiPost(corpo);
    guardarCodigo(r.id, r.codigo);
    try { sessionStorage.removeItem(CHAVE_RASCUNHO); } catch (_) {}
    
    st.tempResultadoInscricao = { id: r.id, codigo: r.codigo };
    $("sucesso-codigo").textContent = r.codigo;
    
    const inputSucessoSenha = $("sucesso-senha");
    if (inputSucessoSenha) inputSucessoSenha.value = "";
    const msgSucessoSenha = $("sucesso-senha-msg");
    if (msgSucessoSenha) msgSucessoSenha.textContent = "";
    let senhaOk = false;
    if (st.f.senha) {
      try {
        await apiPost({ acao: "definir_senha_inscricao", id: r.id, codigo: r.codigo, senha_nova: st.f.senha });
        senhaOk = true;
      } catch (e) { aviso("A inscrição foi salva, mas a senha não: " + e.message + " Use o código abaixo.", "error"); }
    }
    const blocoSenha = $("bloco-senha");
    if (blocoSenha) blocoSenha.classList.toggle("hidden", senhaOk);
    const avisoSenha = $("sucesso-senha-ok");
    if (avisoSenha) { avisoSenha.classList.toggle("hidden", !senhaOk); }

    st.ultimoGrupo = st.f.grupo_sugerido;
    st.dados = await apiGet({ acao: "publico" }).catch(function () { return st.dados; });
    montarInicio();
    ir("tela-sucesso");
    if (typeof window.reveillonCelebrar === "function") window.reveillonCelebrar();
  } catch (e) {
    aviso(e.message, "error");
  } finally { pronto(); btn.disabled = false; }
}

document.addEventListener("DOMContentLoaded", function () {
  const btnDefinirSenha = $("btn-definir-senha");
  if (btnDefinirSenha) {
    btnDefinirSenha.addEventListener("click", async function () {
      const senhaInput = $("sucesso-senha");
      const msgEl = $("sucesso-senha-msg");
      if (!senhaInput || !msgEl) return;
      const senhaNova = senhaInput.value.trim();
      if (senhaNova.length < 4) {
        msgEl.textContent = "A senha deve ter pelo menos 4 caracteres.";
        msgEl.style.color = "var(--cor-erro)";
        return;
      }
      if (!st.tempResultadoInscricao) {
        msgEl.textContent = "Erro: inscrição não encontrada na sessão.";
        msgEl.style.color = "var(--cor-erro)";
        return;
      }
      carregando("Salvando senha...");
      try {
        await apiPost({
          acao: "definir_senha_inscricao",
          id: st.tempResultadoInscricao.id,
          codigo: st.tempResultadoInscricao.codigo,
          senha_nova: senhaNova
        });
        msgEl.textContent = "Senha definida com sucesso!";
        msgEl.style.color = "var(--cor-sucesso)";
      } catch (err) {
        msgEl.textContent = "Erro: " + err.message;
        msgEl.style.color = "var(--cor-erro)";
      } finally {
        pronto();
      }
    });
  }
});

/* ---------------- edição ---------------- */
function montarEditar() {
  const sel = $("editar-nome"); sel.innerHTML = "";
  const salvos = codigosSalvos();
  const o0 = el("option", "", "Escolha seu nome"); o0.value = ""; sel.appendChild(o0);
  st.dados.participantes.slice().sort(function (a, b) { return a.nome.localeCompare(b.nome, "pt-BR"); }).forEach(function (p) {
    const o = el("option", "", p.nome + (salvos[p.id] ? " ✓" : "")); o.value = p.id; sel.appendChild(o);
  });
  sel.onchange = function () { $("editar-codigo").value = salvos[sel.value] || ""; };
  ir("tela-editar");
}

async function abrirEdicao() {
  const id = $("editar-nome").value, codigo = $("editar-codigo").value.trim();
  if (!id || !codigo) return aviso("Escolha o nome e digite o código ou senha.", "error");
  carregando("Abrindo inscrição...");
  try {
    const r = await apiPost({ acao: "minha_inscricao", id: id, codigo: codigo });
    guardarCodigo(id, codigo);
    esconderAviso();
    abrirFormulario(Object.assign(novoFormulario(), r.dados, { outros: r.dados.outros || {} }), { id: id, codigo: codigo });
  } catch (e) { aviso(e.message, "error"); } finally { pronto(); }
}

/* ---------------- encarte ---------------- */
function lerArquivo(arq) {
  return new Promise(function (ok, falha) {
    const fr = new FileReader();
    fr.onload = function () { ok(fr.result); };
    fr.onerror = function () { falha(new Error("Não consegui ler o arquivo.")); };
    fr.readAsDataURL(arq);
  });
}

async function prepararArquivo(arq) {
  const url = await lerArquivo(arq);
  if (arq.type === "application/pdf") return { mime: arq.type, base64: url.split(",")[1], nome: arq.name };
  const img = await new Promise(function (ok, falha) { const i = new Image(); i.onload = function () { ok(i); }; i.onerror = falha; i.src = url; });
  const max = 2200, esc = Math.min(1, max / Math.max(img.width, img.height));
  const cv = document.createElement("canvas");
  cv.width = Math.round(img.width * esc); cv.height = Math.round(img.height * esc);
  cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
  const jpg = cv.toDataURL("image/jpeg", 0.85);
  return { mime: "image/jpeg", base64: jpg.split(",")[1], nome: arq.name.replace(/\.\w+$/, "") + ".jpg" };
}

async function enviarEncartes() {
  const arqs = Array.from($("enc-arquivo").files || []);
  const res = $("enc-resultado");
  if (!arqs.length) { res.textContent = "Escolha uma foto ou PDF primeiro."; return; }
  const btn = $("btn-enviar-encarte"); btn.disabled = true;
  let ok = 0, rep = 0;
  try {
    for (let i = 0; i < arqs.length; i++) {
      const msg = "Enviando " + (i + 1) + " de " + arqs.length + "... não feche esta página.";
      carregando(msg); res.textContent = msg; btn.textContent = "Enviando...";
      const a = await prepararArquivo(arqs[i]);
      const r = await apiPost({ acao: "enviar_encarte", nome_arquivo: a.nome, mime: a.mime, base64: a.base64, mercado: $("enc-mercado").value, enviado_por: $("enc-quem").value });
      if (r.repetido) rep++; else ok++;
    }
    esconderAviso();
    res.textContent = "Recebido! " + ok + " arquivo(s) novo(s)" + (rep ? ", " + rep + " já tinha(m) sido enviado(s)" : "") + ". Obrigado.";
    $("enc-arquivo").value = ""; $("enc-previa").innerHTML = "";
  } catch (e) {
    res.textContent = "Não foi enviado: " + e.message + (ok ? " (" + ok + " arquivo(s) chegaram antes do erro)" : "");
    aviso(e.message, "error");
  } finally { pronto(); btn.disabled = false; btn.textContent = "Enviar"; }
}

/* ---------------- quem vai ---------------- */
function montarQuemVai() {
  const t = $("quem-tabela"); t.innerHTML = "";
  const evs = st.dados.eventos;
  const cab = el("tr"); cab.appendChild(el("th", "", "Nome")); evs.forEach(function (e) { cab.appendChild(el("th", "", e.nome.replace(/^R[ée]veillon\s*/i, ""))); });
  const th = el("thead"); th.appendChild(cab); t.appendChild(th);
  const tb = el("tbody");
  st.dados.participantes.slice().sort(function (a, b) { return a.nome.localeCompare(b.nome, "pt-BR"); }).forEach(function (p) {
    const tr = el("tr"); tr.appendChild(el("td", "", p.nome));
    evs.forEach(function (e) { tr.appendChild(el("td", "", Calc.lista(p.eventos).indexOf(e.id) !== -1 ? "✓" : "")); });
    tb.appendChild(tr);
  });
  t.appendChild(tb);
  $("quem-resumo").textContent = st.dados.participantes.length + " pessoa(s) inscrita(s).";
  ir("tela-quem");
}

/* ---------------- ligações ---------------- */
document.addEventListener("DOMContentLoaded", async function () {
  document.querySelectorAll("[data-voltar]").forEach(function (b) { b.addEventListener("click", function () { ir(b.dataset.voltar); }); });
  $("btn-inscrever").addEventListener("click", function () { abrirFormulario(novoFormulario()); });
  $("btn-editar").addEventListener("click", montarEditar);
  $("btn-abrir-edicao").addEventListener("click", abrirEdicao);
  $("btn-encarte").addEventListener("click", function () { ir("tela-encarte"); });
  $("btn-quem-vai").addEventListener("click", montarQuemVai);
  $("btn-enviar-encarte").addEventListener("click", enviarEncartes);
  $("btn-proximo").addEventListener("click", function () {
    const erro = validarPasso();
    if (erro) return aviso(erro, "error");
    esconderAviso(); st.passo++; mostrarPasso(); salvarRascunho();
    history.pushState({ tela: "tela-form", passo: st.passo }, "", "#form");
    window.scrollTo({ top: 0 });
  });
  $("btn-anterior").addEventListener("click", function () { lerCampos(); st.passo--; mostrarPasso(); window.scrollTo({ top: 0 }); });
  $("btn-salvar").addEventListener("click", salvar);
  $("btn-outra-pessoa").addEventListener("click", function () { abrirFormulario(novoFormulario(st.ultimoGrupo)); });
  $("enc-arquivo").addEventListener("change", function () {
    const box = $("enc-previa"); box.innerHTML = "";
    Array.from(this.files || []).forEach(function (f) {
      if (/^image\//.test(f.type)) { const i = el("img", "preview-img"); i.alt = "Prévia"; i.src = URL.createObjectURL(f); box.appendChild(i); }
      else box.appendChild(el("p", "helper-text", "PDF: " + f.name));
    });
  });
  history.replaceState({ tela: "tela-inicio" }, "", location.pathname);
  if (await carregar()) {
    try {
      const r = JSON.parse(sessionStorage.getItem(CHAVE_RASCUNHO) || "null");
      if (r && r.f && (r.f.nome || r.f.itens.length)) {
        abrirFormulario(r.f, r.editando);
        st.passo = r.passo || 1;
        if (r.tempCats) st.tempCategoriasNovas = r.tempCats;
        mostrarPasso();
      }
    } catch (_) {}
  }
});
