/**
 * publico.js — formulário público do Réveillon 2026/2027
 * Telas: início, editar (nome + código), formulário em 4 passos, sucesso, encarte, quem vai.
 * O navegador guarda o código de edição de cada inscrição feita nele (localStorage).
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
  dados: null,          // resposta de ?acao=publico
  passo: 1,
  editando: null,       // {id, codigo} quando é edição
  f: novoFormulario()
};

function novoFormulario(grupo) {
  return { nome: "", tipo: "adulto", grupo_sugerido: grupo || "", telefone: "", eventos: [], itens: [], outros: {}, restricoes: "", observacoes: "" };
}

function codigosSalvos() {
  try { return JSON.parse(localStorage.getItem(CHAVE_CODIGOS) || "{}"); } catch (_) { return {}; }
}
function guardarCodigo(id, codigo) {
  const c = codigosSalvos(); c[id] = codigo;
  try { localStorage.setItem(CHAVE_CODIGOS, JSON.stringify(c)); } catch (_) {}
}
function salvarRascunho() {
  try { sessionStorage.setItem(CHAVE_RASCUNHO, JSON.stringify({ f: st.f, passo: st.passo, editando: st.editando })); } catch (_) {}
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
  carregando("Carregando o cardápio...");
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
  $("btn-inscrever").disabled = !cfg.inscricoes_abertas;
  if (!cfg.inscricoes_abertas) $("btn-inscrever").textContent = "Inscrições fechadas";
  $("btn-encarte").classList.toggle("hidden", !cfg.encartes_abertos);
  const dl = $("lista-grupos"); dl.innerHTML = "";
  (st.dados.grupos || []).forEach(function (g) { const o = el("option"); o.value = g.nome; dl.appendChild(o); });
}

/* ---------------- formulário ---------------- */
function abrirFormulario(f, editando) {
  st.f = f; st.editando = editando || null; st.passo = 1;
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
  // folhas que valem em pelo menos um evento escolhido
  const linhas = st.dados.cardapio.filter(function (r) {
    return escolhidos.some(function (ev) { return Calc.valeNoEvento(r, ev); });
  });
  Calc.arvore(linhas).forEach(function (cat) {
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
      cont.textContent = n ? n + " marcado(s)" : "";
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
    const lab = el("label", "field-label mt-sm", "Outro em " + cat.nome + " (opcional)");
    const inp = el("input", "text-input"); inp.maxLength = 200; inp.value = st.f.outros[cat.nome] || "";
    inp.addEventListener("input", function () { st.f.outros[cat.nome] = inp.value; salvarRascunho(); });
    lab.appendChild(inp);
    corpo.appendChild(lab);
    det.appendChild(corpo);
    atualizarContador();
    box.appendChild(det);
  });
  if (!box.children.length) box.appendChild(el("p", "helper-text", "O cardápio ainda não foi montado pelo organizador."));
}

function rotuloItem(f) {
  let t = f.item + (f.variedade ? " — " + f.variedade : "");
  const e = Calc.norm(f.evento);
  if (e && e !== "ambos" && e !== "todos" && st.f.eventos.length > 1) {
    const ev = eventoPorId(e); if (ev) t += " (só " + ev.nome.replace(/^R[ée]veillon\s*/i, "").toLowerCase() + ")";
  }
  return t;
}

function lerCampos() {
  st.f.nome = $("f-nome").value.trim().replace(/\s+/g, " ");
  st.f.grupo_sugerido = $("f-grupo").value.trim();
  st.f.telefone = $("f-telefone").value.trim();
  st.f.restricoes = $("f-restricoes").value.trim();
  st.f.observacoes = $("f-obs").value.trim();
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
  const outros = Object.keys(st.f.outros).filter(function (k) { return st.f.outros[k]; }).map(function (k) { return k + ": " + st.f.outros[k]; });
  linha("Escolhas do cardápio", nomes.concat(outros).join(", "), 3);
}

async function salvar() {
  lerCampos();
  const btn = $("btn-salvar"); btn.disabled = true;
  carregando("Salvando na planilha...");
  try {
    const corpo = { acao: "inscrever", dados: st.f };
    if (st.editando) { corpo.id = st.editando.id; corpo.codigo = st.editando.codigo; }
    const r = await apiPost(corpo);
    guardarCodigo(r.id, r.codigo);
    try { sessionStorage.removeItem(CHAVE_RASCUNHO); } catch (_) {}
    $("sucesso-codigo").textContent = r.codigo;
    st.ultimoGrupo = st.f.grupo_sugerido;
    st.dados = await apiGet({ acao: "publico" }).catch(function () { return st.dados; });
    montarInicio();
    ir("tela-sucesso");
  } catch (e) {
    aviso(e.message, "error");
  } finally { pronto(); btn.disabled = false; }
}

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
  const id = $("editar-nome").value, codigo = $("editar-codigo").value.trim().toUpperCase();
  if (!id || codigo.length < 6) return aviso("Escolha o nome e digite o código de 6 letras.", "error");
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

/** Reduz fotos grandes (lado maior 2200 px, JPEG 85%) para caber e enviar rápido. */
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
    // volta ao rascunho se a página recarregou no meio do formulário
    try {
      const r = JSON.parse(sessionStorage.getItem(CHAVE_RASCUNHO) || "null");
      if (r && r.f && (r.f.nome || r.f.itens.length)) { abrirFormulario(r.f, r.editando); st.passo = r.passo || 1; mostrarPasso(); }
    } catch (_) {}
  }
});
