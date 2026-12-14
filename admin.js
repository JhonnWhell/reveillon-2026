/**
 * admin.js — área administrativa do Réveillon 2026/2027
 * Lê tudo com admin_estado, calcula com calculos.js (Calc) e grava com admin_*.
 * A chave fica só no sessionStorage desta aba.
 */
const A = { chave: "", d: null, rodadaAtual: null, rateioCompras: null };

/* ===================== acesso ===================== */
async function entrar() {
  A.chave = $("chave").value.trim() || A.chave;
  if (!A.chave) return aviso("Digite a chave.", "error");
  if (await recarregar()) {
    try { sessionStorage.setItem("reveillon_admin", A.chave); } catch (_) {}
    $("tela-login").classList.add("hidden");
    $("tela-admin").classList.remove("hidden");
  }
}

async function recarregar() {
  carregando("Lendo a planilha...");
  try {
    A.d = await apiPost({ acao: "admin_estado", chave: A.chave });
    esconderAviso();
    montarTudo();
    return true;
  } catch (e) { aviso(e.message, "error", recarregar); return false; } finally { pronto(); }
}

async function post(corpo) { return apiPost(Object.assign({ chave: A.chave }, corpo)); }

/* ===================== estado para os cálculos ===================== */
function config() { const c = {}; (A.d.Config || []).forEach(function (r) { c[r.chave] = r.valor; }); return c; }
function eventos() { return (A.d.Eventos || []).filter(function (e) { return Calc.norm(e.ativo) !== "nao"; }); }
function estadoCalc() {
  const prefs = {};
  (A.d.Preferencias || []).forEach(function (p) { prefs[p.participante_id] = Calc.lista(p.itens); });
  return {
    participantes: A.d.Participantes || [], preferencias: prefs, cardapio: A.d.Cardapio || [], produtos: A.d.Produtos || [],
    ofertas: A.d.Ofertas || [], grupos: A.d.Grupos || [], config: config()
  };
}
function rodadasDoEvento(evId) {
  return (A.d.Fechamentos || []).filter(function (f) { return f.evento_id === evId && f.status !== "cancelada"; })
    .sort(function (a, b) { return Number(a.numero) - Number(b.numero); })
    .map(function (f) {
      let det = {}; try { det = JSON.parse(f.detalhe_json || "{}"); } catch (_) {}
      return { id: f.id, numero: Number(f.numero), data_corte: f.data_corte, participantes: Calc.lista(f.participantes), novos: Calc.lista(f.novos), pagantes: Calc.lista(f.pagantes), linhas: det.linhas || [], sobras: det.sobras || [], rateio: det.rateio || {}, total: Calc.num(f.total) };
    });
}
function nomePessoa(id) { const p = (A.d.Participantes || []).filter(function (x) { return x.id === id; })[0]; return p ? p.nome : id; }
function hoje() { return A.d.hoje || new Date().toISOString().slice(0, 10); }

/* ===================== grade editável genérica ===================== */
/**
 * grade(alvo, tabela, linhas, opcoes)
 * opcoes: { colunas, somenteLeitura:[], larguras:{}, selects:{col:[valores]}, chave, novaLinha:{}, filtro:true, extra(linha, tr) }
 */
function grade(alvoId, tabela, linhas, op) {
  op = op || {};
  const alvo = $(alvoId); alvo.innerHTML = "";
  const colunas = op.colunas || Object.keys(linhas[0] || {}).filter(function (c) { return c.charAt(0) !== "_"; });
  const so = op.somenteLeitura || [];
  const sujos = new Map();
  const barra = el("div", "barra");
  let filtro = null;
  if (op.filtro !== false) {
    filtro = el("input", "text-input"); filtro.placeholder = "Filtrar..."; barra.appendChild(filtro);
  }
  if (!op.leitura) {
    const bSalvar = el("button", "btn btn-success btn-sm", "Salvar alterações"); bSalvar.type = "button";
    bSalvar.addEventListener("click", function () { salvarSujos(tabela, sujos, op.chave || "id"); });
    barra.appendChild(bSalvar);
    if (op.novaLinha !== false) {
      const bNova = el("button", "btn btn-outline btn-sm", "+ Nova linha"); bNova.type = "button";
      bNova.addEventListener("click", function () {
        const nova = Object.assign({}, op.novaLinha || {});
        const tr = linhaHtml(nova, true); tbody.insertBefore(tr, tbody.firstChild); sujos.set(tr, nova); tr.classList.add("sujo");
        const primeiro = tr.querySelector("input,select"); if (primeiro) primeiro.focus();
      });
      barra.appendChild(bNova);
    }
  }
  const bCsv = el("button", "btn btn-outline btn-sm", "CSV"); bCsv.type = "button";
  bCsv.addEventListener("click", function () { baixarArquivo(tabela + ".csv", Calc.csv(linhas, colunas)); });
  barra.appendChild(bCsv);
  barra.appendChild(el("span", "mini", linhas.length + " linha(s)"));
  alvo.appendChild(barra);

  const wrap = el("div", "grade-wrap");
  const t = el("table", "grade");
  const th = el("tr");
  if (op.selecionar) th.appendChild(el("th", "", "✓"));
  colunas.forEach(function (c) { th.appendChild(el("th", "", c)); });
  if (op.extra) th.appendChild(el("th", "", ""));
  const thead = el("thead"); thead.appendChild(th); t.appendChild(thead);
  const tbody = el("tbody"); t.appendChild(tbody);

  function linhaHtml(l, nova) {
    const tr = el("tr");
    if (Calc.norm(l.ativo) === "nao") tr.classList.add("inativo");
    tr._linha = l;
    if (op.selecionar) {
      const td = el("td"); const cb = el("input"); cb.type = "checkbox"; cb.className = "sel"; td.appendChild(cb); tr.appendChild(td);
    }
    colunas.forEach(function (c) {
      const td = el("td");
      if (op.leitura || (so.indexOf(c) !== -1 && !nova) || c === "id" && !nova) {
        td.textContent = l[c] === undefined ? "" : l[c];
        if (c === "id") td.className = "mini";
      } else {
        let inp;
        if (op.selects && op.selects[c]) {
          inp = el("select");
          const vals = typeof op.selects[c] === "function" ? op.selects[c]() : op.selects[c];
          const atual = l[c] || "";
          const lista = vals.slice();
          if (atual && !lista.some(function (v) { return (v.v !== undefined ? v.v : v) === atual; })) lista.push(atual);
          [""].concat(lista).forEach(function (v) {
            const o = el("option", "", v.t !== undefined ? v.t : v); o.value = v.v !== undefined ? v.v : v; inp.appendChild(o);
          });
          inp.value = atual;
        } else {
          inp = el("input"); inp.value = l[c] === undefined ? "" : l[c];
          if (op.larguras && op.larguras[c]) inp.style.minWidth = op.larguras[c];
        }
        inp.addEventListener("change", function () {
          l[c] = inp.value; sujos.set(tr, l); tr.classList.add("sujo");
        });
        td.appendChild(inp);
      }
      tr.appendChild(td);
    });
    if (op.extra) { const td = el("td"); op.extra(l, td); tr.appendChild(td); }
    return tr;
  }
  linhas.forEach(function (l) { tbody.appendChild(linhaHtml(l)); });
  if (filtro) filtro.addEventListener("input", function () {
    const q = Calc.norm(filtro.value);
    Array.from(tbody.children).forEach(function (tr) {
      tr.classList.toggle("hidden", q && Calc.norm(Object.values(tr._linha).join(" ")).indexOf(q) === -1);
    });
  });
  wrap.appendChild(t); alvo.appendChild(wrap);
  return { tbody: tbody, marcadas: function () { return Array.from(tbody.querySelectorAll("input.sel:checked")).map(function (cb) { return cb.closest("tr")._linha; }); } };
}

async function salvarSujos(tabela, sujos, chave) {
  if (!sujos.size) return aviso("Nada alterado.", "info");
  carregando("Salvando " + sujos.size + " linha(s)...");
  let n = 0;
  try {
    for (const [tr, l] of sujos) {
      const linha = {}; Object.keys(l).forEach(function (k) { if (k.charAt(0) !== "_") linha[k] = l[k]; });
      await post({ acao: "admin_salvar", tabela: tabela, linha: linha });
      n++; tr.classList.remove("sujo");
    }
    sujos.clear();
    await recarregar();
    aviso(n + " linha(s) salvas em " + tabela + ".", "info");
  } catch (e) { aviso("Parou na linha " + (n + 1) + ": " + e.message, "error"); } finally { pronto(); }
}

/* ===================== montagem ===================== */
function montarTudo() {
  preencherSelectEventos("precos-evento"); preencherSelectEventos("rodada-evento");
  if (!$("rodada-corte").value) $("rodada-corte").value = config().proximo_corte || hoje();
  $("rodada-quem").value = config().quem_paga_rodada_extra === "todos" ? "todos" : "novos";
  montarPainel(); montarPessoas(); montarCardapio(); montarOfertas(); montarPrecos(); montarComprasFechadas(); montarRateioSelect(); montarConfig(); montarExportar();
  A.rodadaAtual = null; $("t-rodada").innerHTML = "";
}

function preencherSelectEventos(id) {
  const s = $(id); const atual = s.value; s.innerHTML = "";
  eventos().forEach(function (e) { const o = el("option", "", e.nome + " (" + Calc.dataBR(e.data) + ")"); o.value = e.id; s.appendChild(o); });
  if (atual) s.value = atual;
}

function kpi(box, valor, rotulo) { const k = el("div", "kpi"); k.appendChild(el("b", "", valor)); k.appendChild(el("span", "", rotulo)); box.appendChild(k); }

function montarPainel() {
  const p = $("p-painel"); p.innerHTML = "";
  const est = estadoCalc(); const cfg = est.config;
  eventos().forEach(function (ev) {
    const c = el("div", "card");
    c.appendChild(el("h2", "", ev.nome + " — " + Calc.dataBR(ev.data)));
    const pessoas = Calc.participantesDoEvento(est.participantes, ev.id);
    const plano = Calc.planoEvento(est, ev, hoje());
    const pesos = pessoas.reduce(function (s, x) { return s + Calc.pesoRateio(x, cfg); }, 0);
    const rods = rodadasDoEvento(ev.id);
    const fechado = rods.reduce(function (s, r) { return s + (r.total || 0); }, 0);
    const box = el("div", "cartoes");
    kpi(box, pessoas.length, "inscritos (" + pessoas.filter(function (x) { return Calc.norm(x.tipo) === "crianca"; }).length + " crianças)");
    kpi(box, Calc.fmtReais(plano.total), "custo estimado total (lista atual)");
    kpi(box, pesos ? Calc.fmtReais(plano.total / pesos) : "—", "por adulto (criança paga " + (Calc.num(cfg.rateio_crianca) * 100 || 50) + "%)");
    kpi(box, rods.length + " / " + Calc.fmtReais(fechado), "rodadas fechadas / valor fechado");
    const semPreco = plano.linhas.filter(function (l) { return l.fonte === "sem_preco"; }).length;
    kpi(box, semPreco, "produtos sem preço");
    c.appendChild(box);
    p.appendChild(c);
  });
  const pend = (A.d.Ofertas || []).filter(function (o) { return o.status === "pendente"; }).length;
  const encErro = (A.d.Encartes || []).filter(function (e) { return e.status === "erro"; }).length;
  const encFila = (A.d.Encartes || []).filter(function (e) { return e.status === "pendente" || e.status === "processando"; }).length;
  const semGrupo = (A.d.Participantes || []).filter(function (x) { return x.grupo_sugerido && !x.grupo_id && Calc.norm(x.ativo) !== "nao"; }).length;
  const c = el("div", "card");
  c.appendChild(el("h2", "", "Pendências"));
  const ul = el("ul");
  [[pend, "oferta(s) aguardando validação"], [encFila, "encarte(s) na fila do OCR (o PC processa a cada 10 min)"], [encErro, "encarte(s) com erro no OCR"], [semGrupo, "pessoa(s) com grupo sugerido ainda não ligado"]]
    .forEach(function (x) { if (x[0]) ul.appendChild(el("li", "", x[0] + " " + x[1])); });
  if (!ul.children.length) ul.appendChild(el("li", "", "Nada pendente."));
  c.appendChild(ul);
  p.appendChild(c);
}

function montarPessoas() {
  const grupos = function () { return (A.d.Grupos || []).map(function (g) { return { v: g.id, t: g.nome }; }); };
  grade("g-participantes", "Participantes", A.d.Participantes || [], {
    colunas: ["id", "nome", "tipo", "eventos", "grupo_id", "grupo_sugerido", "telefone", "restricoes", "observacoes", "codigo", "ativo", "criado_em", "atualizado_em"],
    somenteLeitura: ["codigo", "criado_em", "atualizado_em"],
    selects: { tipo: ["adulto", "crianca", "bebe"], grupo_id: grupos, ativo: ["Sim", "Nao"] },
    novaLinha: { tipo: "adulto", eventos: "janta;almoco", ativo: "Sim" }
  });
  grade("g-grupos", "Grupos", A.d.Grupos || [], {
    colunas: ["id", "nome", "pagador_unico", "responsavel", "observacoes", "ativo"],
    selects: { pagador_unico: ["Sim", "Nao"], ativo: ["Sim", "Nao"] },
    novaLinha: { pagador_unico: "Sim", ativo: "Sim" },
    extra: function (g, td) {
      const m = (A.d.Participantes || []).filter(function (p) { return p.grupo_id === g.id; }).map(function (p) { return p.nome; });
      td.appendChild(el("span", "mini", m.join(", ")));
    }
  });
  const porItem = {}; (A.d.Cardapio || []).forEach(function (c) { porItem[c.id] = c; });
  const prefs = (A.d.Preferencias || []).map(function (p) {
    return { pessoa: nomePessoa(p.participante_id), escolhas: Calc.lista(p.itens).map(function (id) { return porItem[id] ? porItem[id].item : id; }).join(", "), outros: p.outros, atualizado_em: p.atualizado_em };
  });
  grade("g-prefs", "Preferencias", prefs, { leitura: true });
}

async function criarGruposSugeridos() {
  const ps = (A.d.Participantes || []).filter(function (p) { return p.grupo_sugerido && !p.grupo_id && Calc.norm(p.ativo) !== "nao"; });
  if (!ps.length) return aviso("Ninguém com grupo sugerido sem grupo.", "info");
  carregando("Criando grupos...");
  try {
    const porNome = {};
    (A.d.Grupos || []).forEach(function (g) { porNome[Calc.norm(g.nome).replace(/^grupo /, "")] = g.id; });
    for (const p of ps) {
      const k = Calc.norm(p.grupo_sugerido).replace(/^grupo /, "");
      if (!porNome[k]) {
        const nome = /^grupo /i.test(p.grupo_sugerido) ? p.grupo_sugerido : "Grupo " + p.grupo_sugerido;
        const r = await post({ acao: "admin_salvar", tabela: "Grupos", linha: { nome: nome, pagador_unico: "Sim", ativo: "Sim" } });
        porNome[k] = r.linha.id;
      }
      await post({ acao: "admin_salvar", tabela: "Participantes", linha: { id: p.id, grupo_id: porNome[k] } });
    }
    await recarregar();
    aviso(ps.length + " pessoa(s) ligadas a grupos. Confira a aba de grupos.", "info");
  } catch (e) { aviso(e.message, "error"); } finally { pronto(); }
}

function montarCardapio() {
  const prods = function () { return (A.d.Produtos || []).map(function (p) { return { v: p.id, t: p.nome }; }); };
  const linhas = (A.d.Cardapio || []).slice().sort(function (a, b) { return (Calc.num(a.ordem) || 999) - (Calc.num(b.ordem) || 999); });
  grade("g-cardapio", "Cardapio", linhas, {
    colunas: ["id", "ordem", "evento", "categoria", "subcategoria", "item", "variedade", "consumo", "unidade", "todos", "produto_id", "ativo"],
    selects: { evento: ["ambos", "janta", "almoco"], unidade: ["g", "kg", "ml", "l", "un"], todos: ["Sim", "Nao"], ativo: ["Sim", "Nao"], produto_id: prods },
    novaLinha: { evento: "ambos", unidade: "g", ativo: "Sim", ordem: "999" }
  });
}

function montarOfertas() {
  const encs = (A.d.Encartes || []).slice().reverse();
  grade("g-encartes", "Encartes", encs, {
    leitura: true, colunas: ["id", "enviado_em", "nome_arquivo", "mercado_informado", "enviado_por", "status", "tentativas", "modelo", "obs"],
    extra: function (e, td) {
      const a = el("a", "btn-link", "abrir"); a.href = "https://drive.google.com/file/d/" + encodeURIComponent(e.arquivo_id) + "/view"; a.target = "_blank"; a.rel = "noopener";
      td.appendChild(a);
      if (e.status === "erro" || e.status === "extraido") {
        const b = el("button", "btn-link", "reprocessar"); b.type = "button";
        b.addEventListener("click", async function () { carregando("..."); try { await post({ acao: "admin_reprocessar_encarte", id: e.id }); await recarregar(); } catch (x) { aviso(x.message); } finally { pronto(); } });
        td.appendChild(b);
      }
    }
  });
  const prods = function () { return (A.d.Produtos || []).map(function (p) { return { v: p.id, t: p.nome }; }); };
  const colunas = ["id", "produto_texto", "produto_id", "marca_variedade", "mercado", "preco", "unidade", "qtd_embalagem", "unidade_embalagem", "preco_base", "base", "valido_de", "valido_ate", "dias_semana", "condicoes", "status", "origem"];
  const sel = { produto_id: prods, status: ["pendente", "aprovada", "rejeitada", "duplicada"], unidade: ["kg", "g", "100g", "l", "ml", "un", "pacote", "bandeja", "caixa", "dz"] };
  const pend = (A.d.Ofertas || []).filter(function (o) { return o.status === "pendente"; }).map(function (o) {
    if (!o.produto_id) { // sugestão automática pelo nome ou sinônimo
      const n = Calc.norm(o.produto_texto);
      const p = (A.d.Produtos || []).filter(function (x) {
        return n.indexOf(x.nome_norm || Calc.norm(x.nome)) !== -1 || Calc.lista(x.sinonimos).some(function (s) { return s && n.indexOf(Calc.norm(s)) !== -1; });
      })[0];
      if (p) o.produto_id = p.id;
    }
    return o;
  });
  A.gradePend = grade("g-ofertas-pend", "Ofertas", pend, { colunas: colunas, selects: sel, somenteLeitura: ["preco_base", "base", "origem"], selecionar: true, novaLinha: false });
  grade("g-ofertas", "Ofertas", (A.d.Ofertas || []).filter(function (o) { return o.status !== "pendente"; }).slice().reverse(), {
    colunas: colunas, selects: sel, somenteLeitura: ["preco_base", "base", "origem"],
    novaLinha: { status: "aprovada", origem: "manual", unidade: "kg", valido_de: hoje() }
  });
}

async function validarMarcadas(status) {
  const ls = A.gradePend.marcadas();
  if (!ls.length) return aviso("Marque as ofertas na primeira coluna.", "info");
  carregando("Validando " + ls.length + " oferta(s)...");
  try {
    const itens = ls.map(function (l) { const o = {}; Object.keys(l).forEach(function (k) { if (k.charAt(0) !== "_") o[k] = l[k]; }); o.status = status; return o; });
    const r = await post({ acao: "admin_validar_ofertas", itens: itens });
    await recarregar();
    const dup = r.resultado.filter(function (x) { return x.status === "duplicada"; }).length;
    aviso(ls.length + " validada(s)" + (dup ? ", " + dup + " duplicada(s) de ofertas já aprovadas" : "") + ".", "info");
  } catch (e) { aviso(e.message, "error"); } finally { pronto(); }
}

function selo(fonte) {
  const nomes = { oferta: "oferta encontrada", media: "preço médio", manual: "estimativa manual", sem_preco: "sem preço" };
  return el("span", "selo selo-" + fonte, nomes[fonte] || fonte);
}

function tabelaSimples(cols, linhas) {
  const t = el("table", "grade"); const h = el("tr");
  cols.forEach(function (c) { h.appendChild(el("th", c.num ? "num" : "", c.t)); });
  const th = el("thead"); th.appendChild(h); t.appendChild(th);
  const tb = el("tbody");
  linhas.forEach(function (l) {
    const tr = el("tr");
    cols.forEach(function (c) {
      const td = el("td", c.num ? "num" : "");
      const v = c.f(l);
      if (v instanceof Node) td.appendChild(v); else td.textContent = v === undefined || v === null ? "" : v;
      tr.appendChild(td);
    });
    tb.appendChild(tr);
  });
  t.appendChild(tb);
  const w = el("div", "grade-wrap"); w.appendChild(t); return w;
}

function textoJanela(l) {
  if (!l.janela) return "";
  const j = l.janela;
  return "de " + Calc.dataBR(j.de) + " a " + Calc.dataBR(j.ate) + (j.dias && j.dias.length ? " (" + j.dias.join(", ") + ")" : "");
}

function montarPrecos() {
  const ev = eventos().filter(function (e) { return e.id === $("precos-evento").value; })[0] || eventos()[0];
  const box = $("t-precos"); box.innerHTML = "";
  if (!ev) return;
  // todos os produtos do catálogo (não só os que a lista atual pede), com a quantidade do plano quando houver
  const plano = Calc.planoEvento(estadoCalc(), ev, hoje());
  const noPlano = {}; plano.linhas.forEach(function (l) { if (l.produto_id) noPlano[l.produto_id] = l; });
  const linhas = plano.linhas.filter(function (l) { return !l.produto_id; }).concat((A.d.Produtos || []).filter(function (p) { return Calc.norm(p.ativo) !== "nao"; }).map(function (p) {
    if (noPlano[p.id]) return noPlano[p.id];
    const a = Calc.analisarPreco({ produto_id: p.id, nome: p.nome, base: p.base || "un" }, A.d.Ofertas || [], { hoje: hoje(), dataEvento: Calc.data(ev.data), produtos: A.d.Produtos });
    return { nome: p.nome, base: p.base || "un", qtd_compra: 0, preco: a.preco, fonte: a.fonte, mercado: a.melhor ? a.melhor.mercado : "", data_compra: a.compra ? a.compra.data : "", janela: a.compra, media: a.media, porMercado: a.porMercado };
  })).sort(function (a, b) { return (b.qtd_compra > 0) - (a.qtd_compra > 0) || (b.preco > 0) - (a.preco > 0) || a.nome.localeCompare(b.nome, "pt-BR"); });
  box.appendChild(tabelaSimples([
    { t: "Produto", f: function (l) { return l.nome; } },
    { t: "Precisa", num: true, f: function (l) { return l.qtd_compra ? Calc.fmtQtd(l.qtd_compra, l.base) : ""; } },
    { t: "Preço usado", num: true, f: function (l) { return l.preco ? Calc.fmtReais(l.preco) + "/" + l.base : "—"; } },
    { t: "Fonte", f: function (l) { return selo(l.fonte); } },
    { t: "Melhor mercado", f: function (l) { return l.mercado; } },
    { t: "Comprar", f: function (l) { return l.data_compra ? Calc.dataBR(l.data_compra) + " — " + textoJanela(l) : ""; } },
    { t: "Média geral", num: true, f: function (l) { return l.media ? Calc.fmtReais(l.media) : ""; } },
    { t: "Por mercado (média / menor)", f: function (l) { return Object.keys(l.porMercado || {}).map(function (m) { const x = l.porMercado[m]; return m + ": " + Calc.fmtReais(x.media) + " / " + Calc.fmtReais(x.min); }).join(" · "); } }
  ], linhas));
  grade("g-produtos", "Produtos", A.d.Produtos || [], {
    colunas: ["id", "nome", "categoria", "base", "sinonimos", "preco_manual", "ativo"],
    selects: { base: ["kg", "l", "un"], ativo: ["Sim", "Nao"] }, novaLinha: { base: "kg", ativo: "Sim" }
  });
}

/* ===================== rodadas ===================== */
function calcularRodada() {
  const ev = eventos().filter(function (e) { return e.id === $("rodada-evento").value; })[0];
  if (!ev) return;
  const ant = rodadasDoEvento(ev.id);
  const r = Calc.calcularRodada(estadoCalc(), ev, ant, { hoje: hoje(), quemPagaExtra: $("rodada-quem").value });
  A.rodadaAtual = r;
  const box = $("t-rodada"); box.innerHTML = "";
  const k = el("div", "cartoes");
  kpi(k, "Rodada " + r.numero, ant.length ? "já fechadas: " + ant.length : "primeira rodada");
  kpi(k, r.participantes.length, "inscritos agora (" + r.novos.length + " novos nesta rodada)");
  kpi(k, Calc.fmtReais(r.diferenca.total), ant.length ? "a comprar nesta rodada (só a diferença)" : "a comprar");
  kpi(k, Calc.fmtReais(r.plano.total), "custo do plano completo");
  box.appendChild(k);
  box.appendChild(el("h3", "", "Lista de compras desta rodada"));
  box.appendChild(tabelaSimples([
    { t: "Produto", f: function (l) { return l.nome; } },
    { t: "Itens do cardápio", f: function (l) { return (l.itens || []).join(", "); } },
    { t: "Quantidade", num: true, f: function (l) { return Calc.fmtQtd(l.qtd_compra, l.base); } },
    { t: "Já fechado antes", num: true, f: function (l) { return l.ja_consolidado ? Calc.fmtQtd(l.ja_consolidado, l.base) : ""; } },
    { t: "Preço", num: true, f: function (l) { return l.preco ? Calc.fmtReais(l.preco) + "/" + l.base : "—"; } },
    { t: "Fonte", f: function (l) { return selo(l.fonte); } },
    { t: "Onde e quando", f: function (l) { return l.mercado ? l.mercado + ", " + Calc.dataBR(l.data_compra) : ""; } },
    { t: "Total", num: true, f: function (l) { return Calc.fmtReais(l.total); } }
  ], r.diferenca.linhas));
  if (r.diferenca.sobras.length) {
    box.appendChild(el("h3", "", "Sobras (fechado a mais do que a lista atual pede)"));
    box.appendChild(el("p", "mini", "Não gera devolução automática: confira se dá para cancelar a compra ou aproveitar."));
    box.appendChild(tabelaSimples([{ t: "Produto", f: function (s) { return s.nome; } }, { t: "Sobra", num: true, f: function (s) { return Calc.fmtQtd(s.sobra, s.base); } }], r.diferenca.sobras));
  }
  box.appendChild(el("h3", "", "Rateio financeiro desta rodada (" + (r.pagantes.length === r.participantes.length ? "todos" : "só os novos") + ")"));
  box.appendChild(tabelaRateioFin(r.rateio));
  const b = el("button", "btn btn-success btn-lg mt-md", "Fechar rodada " + r.numero + " com corte em " + Calc.dataBR($("rodada-corte").value));
  b.type = "button";
  b.addEventListener("click", fecharRodada);
  box.appendChild(b);
  box.appendChild(el("p", "mini", "Fechar congela esta lista, os preços e o rateio. Depois disso nada desta rodada muda; quem entrar depois cai na rodada " + (r.numero + 1) + "."));
  const bcsv = el("button", "btn btn-outline btn-sm", "CSV da lista"); bcsv.type = "button";
  bcsv.addEventListener("click", function () { baixarArquivo("rodada" + r.numero + "_" + ev.id + ".csv", Calc.csv(r.diferenca.linhas.map(linhaCsv))); });
  box.appendChild(bcsv);
}

function linhaCsv(l) {
  return { produto: l.nome, itens: (l.itens || []).join(", "), quantidade: Calc.arred(l.qtd_compra, 3), unidade: l.base, preco: l.preco, fonte: l.fonte, mercado: l.mercado, data_compra: Calc.dataBR(l.data_compra), janela: textoJanela(l), total: l.total };
}

function tabelaRateioFin(rateio) {
  return tabelaSimples([
    { t: "Unidade pagadora", f: function (u) { return u.nome; } },
    { t: "Membros", f: function (u) { return (u.membros || []).join(", "); } },
    { t: "Valor", num: true, f: function (u) { return Calc.fmtReais(u.valor); } }
  ], (rateio.porUnidade || []).slice().sort(function (a, b) { return b.valor - a.valor; }));
}

async function fecharRodada() {
  const r = A.rodadaAtual; if (!r) return;
  const corte = $("rodada-corte").value;
  if (!confirm("Fechar a rodada " + r.numero + " de " + r.evento_id + " (" + Calc.fmtReais(r.diferenca.total) + ")? Isso não pode ser desfeito pela tela.")) return;
  carregando("Fechando rodada...");
  try {
    const linhas = r.diferenca.linhas.map(function (l) {
      return { chave: l.chave, produto_id: l.produto_id, nome: l.nome, base: l.base, qtd_compra: l.qtd_compra, preco: l.preco, fonte: l.fonte, mercado: l.mercado, data_compra: l.data_compra, total: l.total, itens: l.itens };
    });
    await post({ acao: "admin_fechar_rodada", rodada: {
      evento_id: r.evento_id, numero: r.numero, data_corte: corte, participantes: r.participantes, novos: r.novos, pagantes: r.pagantes,
      linhas: linhas, sobras: r.diferenca.sobras, rateio: { porUnidade: r.rateio.porUnidade, porPessoa: r.rateio.porPessoa, total: r.rateio.total }, opcoes: { quemPagaExtra: $("rodada-quem").value }
    } });
    await recarregar();
    aviso("Rodada " + r.numero + " fechada. Veja a aba Rateio para dividir as compras.", "info");
  } catch (e) { aviso(e.message, "error"); } finally { pronto(); }
}

function montarComprasFechadas() {
  grade("g-compras", "Compras", (A.d.Compras || []).slice().reverse(), {
    colunas: ["id", "evento_id", "rodada", "nome", "qtd", "base", "preco_previsto", "fonte_preco", "mercado", "data_compra", "total_previsto", "comprado", "valor_real", "obs"],
    somenteLeitura: ["evento_id", "rodada", "nome", "qtd", "base", "preco_previsto", "fonte_preco", "total_previsto"],
    selects: { comprado: ["Sim", "Nao"] }, novaLinha: false
  });
}

/* ===================== rateio ===================== */
function montarRateioSelect() {
  const s = $("rateio-fech"); const atual = s.value; s.innerHTML = "";
  (A.d.Fechamentos || []).forEach(function (f) {
    const ev = eventos().filter(function (e) { return e.id === f.evento_id; })[0];
    const o = el("option", "", (ev ? ev.nome : f.evento_id) + " — rodada " + f.numero + " (corte " + Calc.dataBR(f.data_corte) + ", " + Calc.fmtReais(f.total) + ")");
    o.value = f.id; s.appendChild(o);
  });
  if (atual) s.value = atual;
  montarRateio();
}

function ultimaVersao(fid, tipo) {
  const rs = (A.d.Rateios || []).filter(function (r) { return r.fechamento_id === fid && r.tipo === tipo; });
  const v = rs.reduce(function (m, r) { return Math.max(m, Number(r.versao) || 1); }, 0);
  return { versao: v, linhas: rs.filter(function (r) { return Number(r.versao || 1) === v; }) };
}

function montarRateio() {
  const box = $("t-rateio"); box.innerHTML = "";
  const fid = $("rateio-fech").value;
  const f = (A.d.Fechamentos || []).filter(function (x) { return x.id === fid; })[0];
  if (!f) { box.appendChild(el("p", "helper-text", "Feche uma rodada na aba Compras e rodadas primeiro.")); return; }
  let det = {}; try { det = JSON.parse(f.detalhe_json || "{}"); } catch (_) {}
  // A. financeiro
  const fin = ultimaVersao(f.id, "financeiro");
  box.appendChild(el("h3", "", "A. Rateio financeiro (versão " + fin.versao + ")"));
  const unidades = fin.linhas.map(function (r) { return { id: r.unidade_id, nome: r.unidade, membros: Calc.lista(r.membros), valor: Calc.num(r.valor) }; });
  const t = el("table", "grade"); const h = el("tr");
  ["Unidade pagadora", "Membros", "Valor (editável)"].forEach(function (c) { h.appendChild(el("th", "", c)); });
  t.appendChild(h);
  unidades.forEach(function (u) {
    const tr = el("tr"); tr.appendChild(el("td", "", u.nome)); tr.appendChild(el("td", "", u.membros.join(", ")));
    const td = el("td", "num"); const inp = el("input"); inp.value = String(u.valor).replace(".", ","); inp.addEventListener("change", function () { u.valor = Calc.num(inp.value) || 0; somaFin(); });
    td.appendChild(inp); tr.appendChild(td); t.appendChild(tr);
  });
  const w = el("div", "grade-wrap"); w.appendChild(t); box.appendChild(w);
  const soma = el("p", "mini"); box.appendChild(soma);
  function somaFin() {
    const s = Calc.arred(unidades.reduce(function (a, u) { return a + u.valor; }, 0), 2);
    soma.textContent = "Soma: " + Calc.fmtReais(s) + " — total da rodada: " + Calc.fmtReais(f.total) + (Math.abs(s - Calc.num(f.total)) > 0.01 ? " (ATENÇÃO: não fecha)" : "");
  }
  somaFin();
  const pessoas = (det.rateio && det.rateio.porPessoa) || [];
  const barraFin = el("div", "barra");
  const bSalvarFin = el("button", "btn btn-success btn-sm", "Salvar ajuste como nova versão"); bSalvarFin.type = "button";
  bSalvarFin.addEventListener("click", async function () {
    carregando("Salvando..."); try { await post({ acao: "admin_salvar_rateio", fechamento_id: f.id, tipo: "financeiro", manual: true, unidades: unidades }); await recarregar(); } catch (e) { aviso(e.message); } finally { pronto(); }
  });
  const bCsvFin = el("button", "btn btn-outline btn-sm", "CSV por unidade"); bCsvFin.type = "button";
  bCsvFin.addEventListener("click", function () { baixarArquivo("rateio_financeiro_" + f.evento_id + "_r" + f.numero + ".csv", Calc.csv(unidades.map(function (u) { return { unidade: u.nome, membros: u.membros.join(", "), valor: u.valor }; }))); });
  const bCsvPes = el("button", "btn btn-outline btn-sm", "CSV por pessoa"); bCsvPes.type = "button";
  bCsvPes.addEventListener("click", function () { baixarArquivo("rateio_pessoas_" + f.evento_id + "_r" + f.numero + ".csv", Calc.csv(pessoas.map(function (p) { return { pessoa: p.nome, peso: p.peso, valor: p.valor }; }))); });
  barraFin.appendChild(bSalvarFin); barraFin.appendChild(bCsvFin); barraFin.appendChild(bCsvPes);
  box.appendChild(barraFin);

  // B. por compras
  box.appendChild(el("h3", "mt-md", "B. Rateio por compras"));
  const comp = ultimaVersao(f.id, "compras");
  const barra = el("div", "barra");
  const seed = el("input", "text-input"); seed.style.maxWidth = "120px"; seed.value = String(Math.floor(Math.random() * 100000)); seed.title = "Sorteio (seed)";
  const bGerar = el("button", "btn btn-primary btn-sm", comp.versao ? "Sortear de novo" : "Sortear distribuição"); bGerar.type = "button";
  barra.appendChild(el("span", "mini", "sorteio nº")); barra.appendChild(seed); barra.appendChild(bGerar);
  box.appendChild(barra);
  const area = el("div"); box.appendChild(area);
  const metas = unidades.map(function (u) { return { id: u.id, nome: u.nome, valor: u.valor, membros: u.membros }; });
  if (comp.versao) {
    const atrib = [];
    comp.linhas.forEach(function (r) { let its = []; try { its = JSON.parse(r.itens_json || "[]"); } catch (_) {} its.forEach(function (a) { atrib.push(a); }); });
    A.rateioCompras = { atribuicoes: atrib, salvo: comp.versao };
    desenharCompras(area, f, metas);
  }
  bGerar.addEventListener("click", function () {
    A.rateioCompras = Calc.melhorRateioCompras(det.linhas || [], metas, Number(seed.value) || 1, 40);
    desenharCompras(area, f, metas);
  });
}

function desenharCompras(area, f, metas) {
  area.innerHTML = "";
  const r = A.rateioCompras;
  const resumo = Calc.resumoAtribuicoes(r.atribuicoes, metas);
  area.appendChild(tabelaSimples([
    { t: "Unidade", f: function (u) { return u.nome; } },
    { t: "Deveria pagar", num: true, f: function (u) { return Calc.fmtReais(u.meta); } },
    { t: "Compras atribuídas", num: true, f: function (u) { return Calc.fmtReais(u.atribuido); } },
    { t: "Diferença (acerta em dinheiro)", num: true, f: function (u) { return (u.diferenca > 0 ? "recebe " : u.diferenca < 0 ? "paga " : "") + Calc.fmtReais(Math.abs(u.diferenca)); } }
  ], resumo));
  area.appendChild(el("h4", "mt-sm", "Quem compra o quê (troque a unidade para ajustar à mão)"));
  const t = el("table", "grade"); const h = el("tr");
  ["Produto", "Quantidade", "Preço", "Valor", "Quem compra"].forEach(function (c) { h.appendChild(el("th", "", c)); });
  t.appendChild(h);
  r.atribuicoes.slice().sort(function (a, b) { return a.unidade.localeCompare(b.unidade) || b.valor - a.valor; }).forEach(function (a) {
    const tr = el("tr");
    tr.appendChild(el("td", "", a.nome)); tr.appendChild(el("td", "num", Calc.fmtQtd(a.qtd, a.base)));
    tr.appendChild(el("td", "num", Calc.fmtReais(a.preco))); tr.appendChild(el("td", "num", Calc.fmtReais(a.valor)));
    const td = el("td"); const s = el("select");
    metas.forEach(function (m) { const o = el("option", "", m.nome); o.value = m.id; s.appendChild(o); });
    s.value = a.unidade_id;
    s.addEventListener("change", function () { a.unidade_id = s.value; a.unidade = metas.filter(function (m) { return m.id === s.value; })[0].nome; desenharCompras(area, f, metas); });
    td.appendChild(s); tr.appendChild(td); t.appendChild(tr);
  });
  const w = el("div", "grade-wrap"); w.appendChild(t); area.appendChild(w);
  const barra = el("div", "barra");
  const bSalvar = el("button", "btn btn-success btn-sm", "Salvar esta distribuição (nova versão)"); bSalvar.type = "button";
  bSalvar.addEventListener("click", async function () {
    const unidades = resumo.map(function (u) {
      const m = metas.filter(function (x) { return x.id === u.id; })[0];
      return { id: u.id, nome: u.nome, valor: u.atribuido, membros: m ? m.membros : [], itens: r.atribuicoes.filter(function (a) { return a.unidade_id === u.id; }) };
    });
    carregando("Salvando...");
    try { await post({ acao: "admin_salvar_rateio", fechamento_id: f.id, tipo: "compras", unidades: unidades, seed: r.seed }); await recarregar(); aviso("Distribuição salva.", "info"); }
    catch (e) { aviso(e.message); } finally { pronto(); }
  });
  const bCsv = el("button", "btn btn-outline btn-sm", "CSV quem compra o quê"); bCsv.type = "button";
  bCsv.addEventListener("click", function () {
    baixarArquivo("quem_compra_" + f.evento_id + "_r" + f.numero + ".csv", Calc.csv(r.atribuicoes.map(function (a) { return { quem: a.unidade, produto: a.nome, quantidade: a.qtd, unidade: a.base, preco: a.preco, valor: a.valor }; })));
  });
  const bImp = el("button", "btn btn-outline btn-sm", "Imprimir"); bImp.type = "button"; bImp.addEventListener("click", function () { window.print(); });
  barra.appendChild(bSalvar); barra.appendChild(bCsv); barra.appendChild(bImp);
  area.appendChild(barra);
}

/* ===================== configuração e exportação ===================== */
function montarConfig() {
  grade("g-eventos", "Eventos", A.d.Eventos || [], { colunas: ["id", "nome", "data", "horario", "local", "ativo"], selects: { ativo: ["Sim", "Nao"] }, novaLinha: { ativo: "Sim" } });
  grade("g-config", "Config", A.d.Config || [], { colunas: ["chave", "valor", "descricao"], somenteLeitura: ["chave", "descricao"], chave: "chave", novaLinha: false, larguras: { valor: "220px" } });
}

function montarExportar() {
  const b = $("botoes-exportar"); b.innerHTML = "";
  ["Participantes", "Grupos", "Preferencias", "Cardapio", "Produtos", "Ofertas", "Encartes", "Fechamentos", "Compras", "Rateios", "Historico"].forEach(function (t) {
    const x = el("button", "btn btn-outline btn-sm", t); x.type = "button";
    x.addEventListener("click", function () { baixarArquivo(t + ".csv", Calc.csv((A.d[t] || []).map(function (l) { const o = Object.assign({}, l); delete o._linha; delete o.codigo; return o; }))); });
    b.appendChild(x);
  });
  eventos().forEach(function (ev) {
    const x = el("button", "btn btn-secondary btn-sm", "Plano completo — " + ev.nome); x.type = "button";
    x.addEventListener("click", function () { baixarArquivo("plano_" + ev.id + ".csv", Calc.csv(Calc.planoEvento(estadoCalc(), ev, hoje()).linhas.map(linhaCsv))); });
    b.appendChild(x);
  });
  const bJson = el("button", "btn btn-outline btn-sm", "Backup completo (JSON)"); bJson.type = "button";
  bJson.addEventListener("click", function () { baixarArquivo("reveillon_backup_" + hoje() + ".json", JSON.stringify(A.d, null, 1), "application/json"); });
  b.appendChild(bJson);
  grade("g-historico", "Historico", (A.d.Historico || []).slice().reverse(), { leitura: true });
}

/* ===================== ligações ===================== */
document.addEventListener("DOMContentLoaded", function () {
  $("btn-entrar").addEventListener("click", entrar);
  $("chave").addEventListener("keydown", function (e) { if (e.key === "Enter") entrar(); });
  $("btn-recarregar").addEventListener("click", recarregar);
  document.querySelectorAll(".aba-btn[data-aba]").forEach(function (b) {
    b.addEventListener("click", function () {
      document.querySelectorAll(".aba-btn").forEach(function (x) { x.classList.toggle("is-active", x === b); });
      document.querySelectorAll(".painel").forEach(function (p) { p.classList.toggle("is-active", p.id === "p-" + b.dataset.aba); });
    });
  });
  $("btn-criar-grupos").addEventListener("click", criarGruposSugeridos);
  $("btn-aprovar-marcadas").addEventListener("click", function () { validarMarcadas("aprovada"); });
  $("btn-rejeitar-marcadas").addEventListener("click", function () { validarMarcadas("rejeitada"); });
  $("btn-nova-oferta").addEventListener("click", function () {
    document.querySelector("#g-ofertas .barra button.btn-outline").click();
    $("g-ofertas").scrollIntoView({ behavior: "smooth" });
  });
  $("precos-evento").addEventListener("change", montarPrecos);
  $("btn-calcular").addEventListener("click", calcularRodada);
  $("rateio-fech").addEventListener("change", montarRateio);
  try { A.chave = sessionStorage.getItem("reveillon_admin") || ""; } catch (_) {}
  if (A.chave) entrar();
});
