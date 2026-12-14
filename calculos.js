/**
 * calculos.js — Réveillon 2026/2027
 * Módulo de cálculo puro (sem acesso a rede, DOM ou planilha).
 * O mesmo arquivo roda em três lugares:
 *   - navegador (admin.html)           -> window.Calc
 *   - Google Apps Script (copiado como arquivo "Calculos") -> Calc global
 *   - Node (testes em ../testes)       -> require('./calculos.js')
 *
 * Unidades-base: massa em kg, volume em l, contagem em un.
 * Datas: texto "AAAA-MM-DD" (ou "DD/MM/AAAA", convertido por data()).
 */
(function (raiz, fabrica) {
  var api = fabrica();
  if (typeof module === "object" && module.exports) module.exports = api;
  else raiz.Calc = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  /* ------------------------------------------------------------------ */
  /* Texto, números e datas                                               */
  /* ------------------------------------------------------------------ */

  function norm(s) {
    if (s === null || s === undefined) return "";
    return String(s)
      .trim()
      .replace(/\s+/g, " ")
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase();
  }

  /** "33,33" | "R$ 1.234,50" | 12.5 -> número (NaN se não der) */
  function num(v) {
    if (typeof v === "number") return v;
    if (v === null || v === undefined) return NaN;
    var s = String(v).replace(/R\$\s*/i, "").replace(/\s/g, "").trim();
    if (s === "") return NaN;
    if (s.indexOf(",") !== -1) s = s.replace(/\./g, "").replace(",", ".");
    var n = parseFloat(s);
    return isNaN(n) ? NaN : n;
  }

  function arred(n, casas) {
    var f = Math.pow(10, casas === undefined ? 2 : casas);
    return Math.round((n + Number.EPSILON) * f) / f;
  }

  function lista(v) {
    if (Array.isArray(v)) return v.filter(function (x) { return x !== "" && x !== null && x !== undefined; });
    if (v === null || v === undefined || v === "") return [];
    return String(v).split(";").map(function (x) { return x.trim(); }).filter(Boolean);
  }

  function sim(v) {
    var n = norm(v);
    return v === true || n === "sim" || n === "s" || n === "true" || n === "1" || n === "x";
  }

  /** Converte "17/12/2026", "17/12" (ano de referência) ou "2026-12-17" em "2026-12-17". "" se inválida. */
  function data(v, anoRef) {
    if (!v) return "";
    if (Object.prototype.toString.call(v) === "[object Date]") {
      if (isNaN(v.getTime())) return "";
      return v.getFullYear() + "-" + pad(v.getMonth() + 1) + "-" + pad(v.getDate());
    }
    var s = String(v).trim();
    var m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (m) return m[1] + "-" + pad(m[2]) + "-" + pad(m[3]);
    m = s.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/);
    if (m) {
      var ano = m[3] ? (m[3].length === 2 ? "20" + m[3] : m[3]) : String(anoRef || new Date().getFullYear());
      return ano + "-" + pad(m[2]) + "-" + pad(m[1]);
    }
    return "";
  }

  function pad(n) { return (Number(n) < 10 ? "0" : "") + Number(n); }

  function dataBR(iso) {
    var m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? m[3] + "/" + m[2] + "/" + m[1] : "";
  }

  function somarDias(iso, dias) {
    var p = iso.split("-").map(Number);
    var d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + dias));
    return d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate());
  }

  var DIAS = ["dom", "seg", "ter", "qua", "qui", "sex", "sab"];
  var NOMES_DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

  function diaSemana(iso) {
    var p = iso.split("-").map(Number);
    return new Date(Date.UTC(p[0], p[1] - 1, p[2])).getUTCDay();
  }

  /** "qua;sab" | "quarta e sábado" | "todos" -> [3,6] ([] = todos os dias) */
  function diasDaSemana(v) {
    var s = norm(Array.isArray(v) ? v.join(";") : v);
    if (!s || /todos|qualquer|diari/.test(s)) return [];
    var r = [];
    DIAS.forEach(function (d, i) {
      if (new RegExp("\\b" + d).test(s) && r.indexOf(i) === -1) r.push(i);
    });
    if (/fim de semana|fds/.test(s)) [0, 6].forEach(function (i) { if (r.indexOf(i) === -1) r.push(i); });
    return r.sort();
  }

  /* ------------------------------------------------------------------ */
  /* Unidades e preço por unidade-base                                    */
  /* ------------------------------------------------------------------ */

  var UNIDADES = {
    mg: { base: "kg", f: 0.000001 }, g: { base: "kg", f: 0.001 }, gr: { base: "kg", f: 0.001 },
    grama: { base: "kg", f: 0.001 }, gramas: { base: "kg", f: 0.001 },
    kg: { base: "kg", f: 1 }, quilo: { base: "kg", f: 1 }, kilo: { base: "kg", f: 1 },
    ml: { base: "l", f: 0.001 }, l: { base: "l", f: 1 }, lt: { base: "l", f: 1 }, litro: { base: "l", f: 1 }, litros: { base: "l", f: 1 },
    un: { base: "un", f: 1 }, und: { base: "un", f: 1 }, unid: { base: "un", f: 1 }, unidade: { base: "un", f: 1 },
    unidades: { base: "un", f: 1 }, pc: { base: "un", f: 1 }, peca: { base: "un", f: 1 }, dz: { base: "un", f: 12 }, duzia: { base: "un", f: 12 }
  };

  /** "100g" | "500 ml" | "kg" | "dz" -> {qtd, unidade} */
  function lerUnidade(txt) {
    var s = norm(txt).replace(/^\//, "").replace(/^por\s+/, "");
    var m = s.match(/^([\d.,]+)\s*([a-z]+)/);
    if (m) return { qtd: num(m[1]), unidade: m[2] };
    m = s.match(/^([a-z]+)/);
    return m ? { qtd: 1, unidade: m[1] } : { qtd: 1, unidade: "" };
  }

  /** Converte quantidade numa unidade para a unidade-base. Unidade desconhecida -> null. */
  function paraBase(qtd, unidade) {
    var u = UNIDADES[norm(unidade)];
    if (!u) return null;
    return { qtd: num(qtd) * u.f, base: u.base };
  }

  /**
   * Preço por unidade-base.
   *  precoBase(33.33, "kg")               -> {preco: 33.33, base: "kg"}
   *  precoBase(12.9, "pacote", 500, "g")  -> {preco: 25.8,  base: "kg"}
   *  precoBase(4.99, "100g")              -> {preco: 49.9,  base: "kg"}
   *  precoBase(9.9, "un")                 -> {preco: 9.9,   base: "un"}
   * Sem como converter -> null.
   */
  function precoBase(preco, unidade, qtdEmb, unidEmb, baseDesejada) {
    var p = num(preco);
    if (!(p > 0)) return null;
    // 1) preço cobrado numa unidade de medida explícita ("kg", "/un", "100g", "2 l")
    var lu = lerUnidade(unidade);
    var direto = UNIDADES[lu.unidade] ? paraBase(lu.qtd, lu.unidade) : null;
    // 2) preço por embalagem ("pacote" de 500 g, lata de 350 ml)
    var emb = null;
    if (qtdEmb && unidEmb) emb = paraBase(qtdEmb, unidEmb);
    else if (unidEmb) { var le = lerUnidade(unidEmb); emb = paraBase(le.qtd, le.unidade); }
    var opcoes = [];
    if (direto && direto.qtd > 0) opcoes.push({ preco: arred(p / direto.qtd, 4), base: direto.base });
    if (emb && emb.qtd > 0) opcoes.push({ preco: arred(p / emb.qtd, 4), base: emb.base });
    if (!direto && /pac|band|cx|caixa|emb|garraf|lata|pote|vidro|saco|fardo/.test(norm(unidade))) opcoes.push({ preco: arred(p, 4), base: "un" });
    if (!opcoes.length) return null;
    if (baseDesejada) {
      var certa = opcoes.filter(function (o) { return o.base === baseDesejada; })[0];
      return certa || null;
    }
    // sem base desejada: embalagem vale mais que "un" genérico (pacote 500 g -> R$/kg)
    if (direto && direto.base === "un" && emb) return opcoes[1];
    return opcoes[0];
  }

  /** Arredonda uma quantidade-base para compra: un -> inteiro acima; kg/l -> 0,1 acima. */
  function qtdCompra(qtd, base) {
    if (!(qtd > 0)) return 0;
    if (base === "un") return Math.ceil(qtd - 1e-9);
    return Math.ceil(qtd * 10 - 1e-9) / 10;
  }

  function fmtQtd(qtd, base) {
    if (base === "kg" && qtd < 1) return arred(qtd * 1000, 0) + " g";
    if (base === "l" && qtd < 1) return arred(qtd * 1000, 0) + " ml";
    return String(arred(qtd, 2)).replace(".", ",") + " " + base;
  }

  function fmtReais(v) {
    var n = arred(Number(v) || 0, 2);
    var partes = n.toFixed(2).split(".");
    partes[0] = partes[0].replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return "R$ " + partes[0] + "," + partes[1];
  }

  /* ------------------------------------------------------------------ */
  /* Ofertas: chave de duplicidade                                        */
  /* ------------------------------------------------------------------ */

  function chaveOferta(o) {
    var pb = o.preco_base !== undefined && o.preco_base !== "" ? num(o.preco_base) : NaN;
    if (isNaN(pb)) {
      var c = precoBase(o.preco, o.unidade, o.qtd_embalagem, o.unidade_embalagem);
      pb = c ? c.preco : num(o.preco);
    }
    return [
      norm(o.produto_id || o.produto_texto),
      norm(o.marca_variedade),
      norm(o.mercado),
      isNaN(pb) ? "" : arred(pb, 2).toFixed(2),
      data(o.valido_de) || "",
      data(o.valido_ate) || ""
    ].join("|");
  }

  /* ------------------------------------------------------------------ */
  /* Cardápio                                                             */
  /* ------------------------------------------------------------------ */

  /**
   * Linhas do cardápio (aba Cardapio). Cada linha é um nó:
   *   categoria só               -> nó de categoria (pode ter consumo = cota por pessoa da categoria)
   *   categoria + subcategoria   -> nó de subcategoria (idem)
   *   ... + item                 -> folha escolhível (consumo por pessoa se escolhido)
   * Campo "evento": janta | almoco | ambos (vazio = ambos). "todos" = Sim: entra para todos, sem escolha.
   */
  function folhas(cardapio) {
    return cardapio.filter(function (r) { return r.item && !naoAtivo(r); });
  }

  function naoAtivo(r) { return norm(r.ativo) === "nao"; }

  function valeNoEvento(r, eventoId) {
    var e = norm(r.evento);
    return !e || e === "ambos" || e === "todos" || lista(e).indexOf(norm(eventoId)) !== -1;
  }

  function arvore(cardapio, eventoId) {
    var cats = [];
    var porCat = {};
    var ordenadas = cardapio.filter(function (r) { return !naoAtivo(r) && (!eventoId || valeNoEvento(r, eventoId)); })
      .slice().sort(function (a, b) { return (num(a.ordem) || 999) - (num(b.ordem) || 999); });
    ordenadas.forEach(function (r) {
      var c = r.categoria || "Outros";
      if (!porCat[c]) { porCat[c] = { nome: c, no: null, subs: [], porSub: {}, itens: [] }; cats.push(porCat[c]); }
      var C = porCat[c];
      if (!r.subcategoria && !r.item) { C.no = r; return; }
      if (r.subcategoria) {
        if (!C.porSub[r.subcategoria]) { C.porSub[r.subcategoria] = { nome: r.subcategoria, no: null, itens: [] }; C.subs.push(C.porSub[r.subcategoria]); }
        if (!r.item) { C.porSub[r.subcategoria].no = r; return; }
        C.porSub[r.subcategoria].itens.push(r);
        return;
      }
      C.itens.push(r);
    });
    cats.forEach(function (c) { delete c.porSub; });
    return cats;
  }

  /** Nó de cota mais próximo (subcategoria, depois categoria) com consumo definido. */
  function cotaDe(folha, cardapio) {
    var sub = null, cat = null;
    cardapio.forEach(function (r) {
      if (naoAtivo(r) || r.item) return;
      if (r.categoria !== folha.categoria) return;
      if (r.subcategoria && r.subcategoria === folha.subcategoria && num(r.consumo) > 0) sub = r;
      if (!r.subcategoria && num(r.consumo) > 0) cat = r;
    });
    return sub || cat;
  }

  /* ------------------------------------------------------------------ */
  /* Pessoas e pesos                                                      */
  /* ------------------------------------------------------------------ */

  function pesoConsumo(p, config) {
    var t = norm(p.tipo);
    if (t === "crianca") return num((config || {}).fator_crianca) >= 0 && !isNaN(num((config || {}).fator_crianca)) ? num(config.fator_crianca) : 0.5;
    if (t === "bebe") return num((config || {}).fator_bebe) >= 0 && !isNaN(num((config || {}).fator_bebe)) ? num(config.fator_bebe) : 0;
    return 1;
  }

  function pesoRateio(p, config) {
    var t = norm(p.tipo);
    var c = config || {};
    if (t === "crianca") return !isNaN(num(c.rateio_crianca)) ? num(c.rateio_crianca) : 0.5;
    if (t === "bebe") return !isNaN(num(c.rateio_bebe)) ? num(c.rateio_bebe) : 0;
    return 1;
  }

  function participantesDoEvento(participantes, eventoId) {
    return participantes.filter(function (p) {
      return !naoAtivo(p) && lista(p.eventos).map(norm).indexOf(norm(eventoId)) !== -1;
    });
  }

  /* ------------------------------------------------------------------ */
  /* Necessidades (quantidades) por evento                                */
  /* ------------------------------------------------------------------ */

  /**
   * estado = { participantes, preferencias: {participante_id: [item_id...]}, cardapio, produtos, config }
   * Devolve { porItem: {item_id: {...}}, porProduto: {chave: {produto_id, nome, base, qtd, qtd_compra, itens:[]}} }
   */
  function necessidades(estado, eventoId) {
    var config = estado.config || {};
    var margem = !isNaN(num(config.margem_seguranca)) ? num(config.margem_seguranca) / 100 : 0.1;
    var card = estado.cardapio || [];
    var leaves = folhas(card).filter(function (f) { return valeNoEvento(f, eventoId); });
    var porId = {};
    leaves.forEach(function (f) { porId[f.id] = f; });
    var porItem = {};

    function somar(f, qtdBase, base, pessoa) {
      if (!porItem[f.id]) porItem[f.id] = { item_id: f.id, folha: f, qtd: 0, base: base, pessoas: 0, nomes: [] };
      porItem[f.id].qtd += qtdBase;
      porItem[f.id].pessoas += 1;
      porItem[f.id].nomes.push(pessoa.nome);
    }

    participantesDoEvento(estado.participantes || [], eventoId).forEach(function (p) {
      var peso = pesoConsumo(p, config);
      var escolhidos = lista((estado.preferencias || {})[p.id]).filter(function (id) { return porId[id] && !sim(porId[id].todos); });
      // itens servidos a todos
      leaves.forEach(function (f) {
        if (!sim(f.todos)) return;
        var b = paraBase(num(f.consumo) || 0, f.unidade || "un");
        if (b) somar(f, b.qtd * peso, b.base, p);
      });
      // itens escolhidos, agrupados pela cota (subcategoria/categoria) quando houver
      var grupos = {};
      escolhidos.forEach(function (id) {
        var f = porId[id];
        var cota = cotaDe(f, card);
        var k = cota ? (cota.id || cota.categoria + "/" + (cota.subcategoria || "")) : "__" + id;
        if (!grupos[k]) grupos[k] = { cota: cota, itens: [] };
        grupos[k].itens.push(f);
      });
      Object.keys(grupos).forEach(function (k) {
        var g = grupos[k];
        g.itens.forEach(function (f) {
          var b;
          if (g.cota) {
            var cb = paraBase(num(g.cota.consumo), g.cota.unidade || f.unidade || "g");
            var fb = paraBase(1, f.unidade || g.cota.unidade || "g");
            if (cb && fb && cb.base === fb.base) b = { qtd: cb.qtd / g.itens.length, base: cb.base };
          }
          if (!b) b = paraBase(num(f.consumo) || 0, f.unidade || "un");
          if (b) somar(f, b.qtd * peso, b.base, p);
        });
      });
    });

    var porProduto = {};
    Object.keys(porItem).forEach(function (id) {
      var it = porItem[id];
      it.qtd = it.qtd * (1 + margem);
      var prod = produtoDaFolha(it.folha, estado.produtos || []);
      var k = prod.chave + "|" + it.base;
      if (!porProduto[k]) porProduto[k] = { chave: k, produto_id: prod.id, nome: prod.nome, base: it.base, qtd: 0, itens: [] };
      porProduto[k].qtd += it.qtd;
      porProduto[k].itens.push(it.folha.item + (it.folha.variedade ? " (" + it.folha.variedade + ")" : ""));
    });
    Object.keys(porProduto).forEach(function (k) {
      var p = porProduto[k];
      p.qtd = arred(p.qtd, 4);
      p.qtd_compra = qtdCompra(p.qtd, p.base);
    });
    return { porItem: porItem, porProduto: porProduto };
  }

  function produtoDaFolha(f, produtos) {
    if (f.produto_id) {
      var achado = produtos.filter(function (p) { return p.id === f.produto_id; })[0];
      if (achado) return { id: achado.id, nome: achado.nome, chave: achado.id };
    }
    var nome = f.item + (f.variedade ? " " + f.variedade : "");
    var porNome = produtos.filter(function (p) { return norm(p.nome) === norm(nome) || norm(p.nome) === norm(f.item); })[0];
    if (porNome) return { id: porNome.id, nome: porNome.nome, chave: porNome.id };
    return { id: "", nome: nome, chave: "nome:" + norm(nome) };
  }

  /* ------------------------------------------------------------------ */
  /* Preços: médias, melhor oferta, recomendação                          */
  /* ------------------------------------------------------------------ */

  function ofertaDoProduto(o, prodNec) {
    if (prodNec.produto_id && o.produto_id) return o.produto_id === prodNec.produto_id;
    var a = norm(o.produto_texto || o.produto), b = norm(prodNec.nome);
    return a && b && (a === b || a.indexOf(b) === 0 || b.indexOf(a) === 0);
  }

  function baseDaOferta(o, baseDesejada) {
    if (o.preco_base !== undefined && o.preco_base !== "" && o.base === baseDesejada) return { preco: num(o.preco_base), base: o.base };
    return precoBase(o.preco, o.unidade, o.qtd_embalagem, o.unidade_embalagem, baseDesejada);
  }

  /**
   * Analisa preços de um produto para um evento.
   * opcoes = { hoje: "AAAA-MM-DD", dataEvento: "AAAA-MM-DD", produtos: [...] }
   * Devolve { preco, fonte: "oferta"|"media"|"manual"|"sem_preco", melhor, media, porMercado, compra: {de, ate, dias, data} }
   */
  function analisarPreco(prodNec, ofertas, opcoes) {
    var hoje = opcoes.hoje, limite = somarDias(opcoes.dataEvento, -1);
    var validas = (ofertas || []).filter(function (o) {
      return norm(o.status) === "aprovada" && ofertaDoProduto(o, prodNec);
    }).map(function (o) {
      var b = baseDaOferta(o, prodNec.base);
      return b && b.base === prodNec.base ? { o: o, preco: b.preco } : null;
    }).filter(Boolean);

    var media = null, porMercado = {};
    if (validas.length) {
      media = arred(validas.reduce(function (s, v) { return s + v.preco; }, 0) / validas.length, 4);
      validas.forEach(function (v) {
        var m = v.o.mercado || "?";
        if (!porMercado[m]) porMercado[m] = { mercado: m, soma: 0, n: 0, min: Infinity };
        porMercado[m].soma += v.preco; porMercado[m].n += 1; porMercado[m].min = Math.min(porMercado[m].min, v.preco);
      });
      Object.keys(porMercado).forEach(function (m) { porMercado[m].media = arred(porMercado[m].soma / porMercado[m].n, 4); delete porMercado[m].soma; });
    }

    var melhor = null;
    validas.forEach(function (v) {
      var de = data(v.o.valido_de) || hoje;
      var ate = data(v.o.valido_ate) || limite;
      var ini = de > hoje ? de : hoje;
      var fim = ate < limite ? ate : limite;
      if (ini > fim) return; // vencida ou só depois do evento
      var dias = diasDaSemana(v.o.dias_semana);
      var d = ini, achou = "";
      for (var i = 0; i < 60 && d <= fim; i++) {
        if (!dias.length || dias.indexOf(diaSemana(d)) !== -1) { achou = d; break; }
        d = somarDias(d, 1);
      }
      if (!achou) return;
      if (!melhor || v.preco < melhor.preco || (v.preco === melhor.preco && achou < melhor.compra.data)) {
        melhor = { preco: v.preco, oferta: v.o, compra: { de: ini, ate: fim, dias: dias.map(function (i) { return NOMES_DIAS[i]; }), data: achou } };
      }
    });

    var manual = NaN;
    var prod = (opcoes.produtos || []).filter(function (p) { return p.id && p.id === prodNec.produto_id; })[0];
    if (prod) manual = num(prod.preco_manual);

    if (melhor) return { preco: melhor.preco, fonte: "oferta", melhor: melhor.oferta, compra: melhor.compra, media: media, porMercado: porMercado };
    if (media !== null) return { preco: media, fonte: "media", melhor: null, compra: null, media: media, porMercado: porMercado };
    if (manual > 0) return { preco: manual, fonte: "manual", melhor: null, compra: null, media: null, porMercado: {} };
    return { preco: 0, fonte: "sem_preco", melhor: null, compra: null, media: null, porMercado: {} };
  }

  /* ------------------------------------------------------------------ */
  /* Plano de compras e orçamento                                         */
  /* ------------------------------------------------------------------ */

  /** Plano completo de um evento (sem descontar rodadas anteriores). */
  function planoEvento(estado, evento, hoje) {
    var nec = necessidades(estado, evento.id);
    var linhas = Object.keys(nec.porProduto).map(function (k) {
      var p = nec.porProduto[k];
      var a = analisarPreco(p, estado.ofertas || [], { hoje: hoje, dataEvento: data(evento.data), produtos: estado.produtos || [] });
      return {
        chave: p.chave, produto_id: p.produto_id, nome: p.nome, base: p.base, itens: p.itens,
        qtd: p.qtd, qtd_compra: p.qtd_compra, preco: a.preco, fonte: a.fonte,
        mercado: a.melhor ? a.melhor.mercado : "", data_compra: a.compra ? a.compra.data : "",
        janela: a.compra, media: a.media, porMercado: a.porMercado,
        total: arred(p.qtd_compra * a.preco, 2)
      };
    }).sort(function (a, b) { return b.total - a.total || a.nome.localeCompare(b.nome); });
    return { evento: evento, linhas: linhas, total: arred(linhas.reduce(function (s, l) { return s + l.total; }, 0), 2), necessidades: nec };
  }

  /**
   * Diferença entre o plano atual e o que já foi consolidado nas rodadas anteriores.
   * consolidado = { chave: qtd_compra já fechada }
   * Devolve linhas só com o que falta (qtd_compra > 0) e lista de sobras (plano menor que o fechado).
   */
  function diferencaRodada(plano, consolidado) {
    var faltas = [], sobras = [];
    plano.linhas.forEach(function (l) {
      var ja = num((consolidado || {})[l.chave]) || 0;
      var falta = l.qtd_compra - ja;
      if (falta > 1e-9) {
        var q = qtdCompra(falta, l.base);
        faltas.push(Object.assign({}, l, { qtd_compra: q, ja_consolidado: ja, total: arred(q * l.preco, 2) }));
      } else if (falta < -1e-9) {
        sobras.push({ chave: l.chave, nome: l.nome, base: l.base, sobra: arred(-falta, 3) });
      }
    });
    Object.keys(consolidado || {}).forEach(function (k) {
      var existe = plano.linhas.some(function (l) { return l.chave === k; });
      if (!existe && num(consolidado[k]) > 0) sobras.push({ chave: k, nome: k.split("|")[0].replace(/^nome:/, ""), base: k.split("|")[1], sobra: num(consolidado[k]) });
    });
    return { linhas: faltas, sobras: sobras, total: arred(faltas.reduce(function (s, l) { return s + l.total; }, 0), 2) };
  }

  /** Soma as quantidades de rodadas fechadas (lista de {linhas:[{chave, qtd_compra}]}) de um evento. */
  function consolidar(rodadasDoEvento) {
    var c = {};
    (rodadasDoEvento || []).forEach(function (r) {
      (r.linhas || []).forEach(function (l) { c[l.chave] = arred((c[l.chave] || 0) + num(l.qtd_compra), 4); });
    });
    return c;
  }

  /* ------------------------------------------------------------------ */
  /* Unidades pagadoras e rateio financeiro                               */
  /* ------------------------------------------------------------------ */

  /** grupos com pagador_unico = Sim viram uma unidade; o resto paga individualmente. */
  function unidadesPagadoras(participantes, grupos) {
    var gp = {};
    (grupos || []).forEach(function (g) { if (!naoAtivo(g)) gp[g.id] = g; });
    var unidades = {}, ordem = [];
    participantes.forEach(function (p) {
      var g = gp[p.grupo_id];
      var id, nome;
      if (g && norm(g.pagador_unico) !== "nao") { id = "g:" + g.id; nome = g.nome; }
      else { id = "p:" + p.id; nome = p.nome; }
      if (!unidades[id]) { unidades[id] = { id: id, nome: nome, membros: [] }; ordem.push(id); }
      unidades[id].membros.push(p);
    });
    return ordem.map(function (id) { return unidades[id]; });
  }

  /**
   * Divide o custo de um evento entre os participantes pelo peso de rateio e soma por unidade pagadora.
   * Devolve { porPessoa: [{id,nome,peso,valor}], porUnidade: [{id,nome,membros:[nomes],valor}], total }
   * O arredondamento em centavos é corrigido na maior parcela para fechar exatamente o total.
   */
  function rateioFinanceiro(custo, pagantes, grupos, config) {
    var pesos = pagantes.map(function (p) { return pesoRateio(p, config); });
    var somaPesos = pesos.reduce(function (s, x) { return s + x; }, 0);
    var porPessoa = pagantes.map(function (p, i) {
      return { id: p.id, nome: p.nome, grupo_id: p.grupo_id || "", peso: pesos[i], valor: somaPesos > 0 ? arred(custo * pesos[i] / somaPesos, 2) : 0 };
    });
    ajustarCentavos(porPessoa, custo);
    var unidades = unidadesPagadoras(pagantes, grupos).map(function (u) {
      var ids = u.membros.map(function (m) { return m.id; });
      var valor = porPessoa.filter(function (x) { return ids.indexOf(x.id) !== -1; }).reduce(function (s, x) { return s + x.valor; }, 0);
      return { id: u.id, nome: u.nome, membros: u.membros.map(function (m) { return m.nome; }), valor: arred(valor, 2) };
    });
    return { porPessoa: porPessoa, porUnidade: unidades, total: arred(custo, 2) };
  }

  function ajustarCentavos(itens, total) {
    if (!itens.length) return;
    var soma = arred(itens.reduce(function (s, x) { return s + x.valor; }, 0), 2);
    var dif = arred(total - soma, 2);
    if (dif !== 0) {
      var maior = itens.reduce(function (a, b) { return b.valor > a.valor ? b : a; }, itens[0]);
      maior.valor = arred(maior.valor + dif, 2);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Rateio por compras (distribuição equilibrada)                        */
  /* ------------------------------------------------------------------ */

  function rng(seed) {
    var a = (Number(seed) >>> 0) || 1;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /**
   * Distribui as linhas de compra entre unidades pagadoras tentando que cada uma
   * compre o valor da sua cota (metas). Itens grandes são divididos quando a unidade permite.
   *   linhas: [{chave, nome, base, qtd_compra, preco}]
   *   metas:  [{id, nome, valor}]
   *   seed:   número; mudar o seed redistribui (sorteio reprodutível)
   * Devolve { atribuicoes: [{unidade_id, unidade, chave, nome, qtd, base, preco, valor}],
   *           porUnidade: [{id, nome, meta, atribuido, diferenca}], maiorDiferenca, seed }
   */
  function rateioCompras(linhas, metas, seed) {
    var r = rng(seed || 1);
    var restante = metas.map(function (m) { return { id: m.id, nome: m.nome, meta: num(m.valor) || 0, atribuido: 0 }; });
    var pedacos = [];
    linhas.forEach(function (l) {
      if (!(l.qtd_compra > 0)) return;
      pedacos.push({ chave: l.chave, nome: l.nome, base: l.base, qtd: l.qtd_compra, preco: l.preco || 0, sorte: r() });
    });
    // maiores primeiro; empates decididos pelo sorteio
    pedacos.sort(function (a, b) { return (b.qtd * b.preco) - (a.qtd * a.preco) || a.sorte - b.sorte; });
    var atrib = [];
    function deficit(u) { return u.meta - u.atribuido; }
    function maisCarente() {
      var embaralhado = restante.slice().sort(function () { return r() - 0.5; });
      return embaralhado.reduce(function (a, b) { return deficit(b) > deficit(a) ? b : a; }, embaralhado[0]);
    }
    var guarda = 0;
    while (pedacos.length && restante.length && guarda++ < 5000) {
      var p = pedacos.shift();
      var u = maisCarente();
      var valor = p.qtd * p.preco;
      var falta = deficit(u);
      // divide se o item é bem maior que o que falta à unidade e se dá para dividir
      var passo = p.base === "un" ? 1 : 0.1;
      if (p.preco > 0 && falta > 0 && valor > falta * 1.15) {
        var q = Math.floor((falta / p.preco) / passo + 1e-9) * passo;
        q = arred(q, 3);
        if (q >= passo && q < p.qtd) {
          atrib.push(linhaAtrib(u, p, q));
          u.atribuido += q * p.preco;
          pedacos.push({ chave: p.chave, nome: p.nome, base: p.base, qtd: arred(p.qtd - q, 3), preco: p.preco, sorte: r() });
          pedacos.sort(function (a, b) { return (b.qtd * b.preco) - (a.qtd * a.preco) || a.sorte - b.sorte; });
          continue;
        }
      }
      atrib.push(linhaAtrib(u, p, p.qtd));
      u.atribuido += valor;
    }
    // itens sem preço não mexem no saldo: reparte em rodízio para ninguém ficar com todos
    var semPreco = atrib.filter(function (a) { return !(a.preco > 0); });
    if (semPreco.length && restante.length) {
      atrib = atrib.filter(function (a) { return a.preco > 0; });
      var roda = restante.slice().sort(function () { return r() - 0.5; });
      semPreco.forEach(function (a, i) {
        var u = roda[i % roda.length];
        a.unidade_id = u.id; a.unidade = u.nome;
        atrib.push(a);
      });
    }
    // junta pedaços do mesmo item para a mesma unidade
    var junto = {};
    var final = [];
    atrib.forEach(function (a) {
      var k = a.unidade_id + "|" + a.chave;
      if (junto[k]) { junto[k].qtd = arred(junto[k].qtd + a.qtd, 3); junto[k].valor = arred(junto[k].qtd * junto[k].preco, 2); }
      else { junto[k] = a; final.push(a); }
    });
    var porUnidade = restante.map(function (u) {
      return { id: u.id, nome: u.nome, meta: arred(u.meta, 2), atribuido: arred(u.atribuido, 2), diferenca: arred(u.atribuido - u.meta, 2) };
    });
    var maior = porUnidade.reduce(function (m, u) { return Math.max(m, Math.abs(u.diferenca)); }, 0);
    return { atribuicoes: final, porUnidade: porUnidade, maiorDiferenca: arred(maior, 2), seed: seed || 1 };
  }

  function linhaAtrib(u, p, q) {
    return { unidade_id: u.id, unidade: u.nome, chave: p.chave, nome: p.nome, qtd: arred(q, 3), base: p.base, preco: p.preco, valor: arred(q * p.preco, 2) };
  }

  /** Tenta vários sorteios e fica com o de menor diferença máxima. */
  function melhorRateioCompras(linhas, metas, seedInicial, tentativas) {
    var melhor = null;
    var s0 = Number(seedInicial) || 1;
    for (var i = 0; i < (tentativas || 30); i++) {
      var r = rateioCompras(linhas, metas, s0 + i);
      if (!melhor || r.maiorDiferenca < melhor.maiorDiferenca) melhor = r;
    }
    return melhor;
  }

  /** Recalcula totais depois de ajuste manual das atribuições. */
  function resumoAtribuicoes(atribuicoes, metas) {
    return metas.map(function (m) {
      var at = atribuicoes.filter(function (a) { return a.unidade_id === m.id; }).reduce(function (s, a) { return s + num(a.qtd) * num(a.preco); }, 0);
      return { id: m.id, nome: m.nome, meta: arred(num(m.valor), 2), atribuido: arred(at, 2), diferenca: arred(at - num(m.valor), 2) };
    });
  }

  /* ------------------------------------------------------------------ */
  /* Rodada completa de um evento                                         */
  /* ------------------------------------------------------------------ */

  /**
   * Calcula a próxima rodada de um evento.
   *   estado: dados atuais
   *   rodadasAnteriores: [{numero, participantes:[ids], linhas:[{chave, qtd_compra}]}] desse evento
   *   opcoes: { hoje, quemPagaExtra: "novos"|"todos" }
   * Devolve { numero, participantes, novos, plano, diferenca, pagantes, rateio }
   */
  function calcularRodada(estado, evento, rodadasAnteriores, opcoes) {
    opcoes = opcoes || {};
    var anteriores = rodadasAnteriores || [];
    var plano = planoEvento(estado, evento, opcoes.hoje);
    var dif = diferencaRodada(plano, consolidar(anteriores));
    var atuais = participantesDoEvento(estado.participantes || [], evento.id);
    var jaContados = {};
    anteriores.forEach(function (r) { lista(r.participantes).forEach(function (id) { jaContados[id] = true; }); });
    var novos = atuais.filter(function (p) { return !jaContados[p.id]; });
    var pagantes = anteriores.length === 0 || opcoes.quemPagaExtra === "todos" || !novos.length ? atuais : novos;
    var rateio = rateioFinanceiro(dif.total, pagantes, estado.grupos || [], estado.config || {});
    return {
      numero: anteriores.length + 1,
      evento_id: evento.id,
      participantes: atuais.map(function (p) { return p.id; }),
      novos: novos.map(function (p) { return p.id; }),
      plano: plano,
      diferenca: dif,
      pagantes: pagantes.map(function (p) { return p.id; }),
      rateio: rateio
    };
  }

  /* ------------------------------------------------------------------ */
  /* CSV                                                                  */
  /* ------------------------------------------------------------------ */

  function csv(linhas, colunas) {
    var cols = colunas || (linhas[0] ? Object.keys(linhas[0]) : []);
    function cel(v) {
      if (v === null || v === undefined) return "";
      if (typeof v === "object") v = JSON.stringify(v);
      var s = String(v);
      if (/^[=+\-@]/.test(s)) s = "'" + s; // evita fórmula ao abrir no Excel
      return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    }
    return "﻿" + [cols.join(";")].concat(linhas.map(function (l) {
      return cols.map(function (c) { return cel(l[c]); }).join(";");
    })).join("\r\n");
  }

  return {
    norm: norm, num: num, arred: arred, lista: lista, sim: sim, data: data, dataBR: dataBR, somarDias: somarDias,
    diaSemana: diaSemana, diasDaSemana: diasDaSemana, NOMES_DIAS: NOMES_DIAS,
    UNIDADES: UNIDADES, lerUnidade: lerUnidade, paraBase: paraBase, precoBase: precoBase, qtdCompra: qtdCompra,
    fmtQtd: fmtQtd, fmtReais: fmtReais, chaveOferta: chaveOferta,
    folhas: folhas, arvore: arvore, valeNoEvento: valeNoEvento, cotaDe: cotaDe,
    pesoConsumo: pesoConsumo, pesoRateio: pesoRateio, participantesDoEvento: participantesDoEvento,
    necessidades: necessidades, analisarPreco: analisarPreco, planoEvento: planoEvento,
    diferencaRodada: diferencaRodada, consolidar: consolidar,
    unidadesPagadoras: unidadesPagadoras, rateioFinanceiro: rateioFinanceiro,
    rng: rng, rateioCompras: rateioCompras, melhorRateioCompras: melhorRateioCompras, resumoAtribuicoes: resumoAtribuicoes,
    calcularRodada: calcularRodada, csv: csv
  };
});
