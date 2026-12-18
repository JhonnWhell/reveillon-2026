/**
 * admin-ui.js — UI avançada para a área administrativa do Réveillon 2026/2027
 * JavaScript ES2017 puro, sem frameworks. Textos simples para pessoas mais velhas.
 */

/* ==========================================================================
   1. NAVEGAÇÃO E DOMContentLoaded
   ================================================================          */
function irPara(painelId, alvoId) {
  const painel = document.getElementById(painelId);
  if (!painel) return;

  // Ativar section.painel correta
  document.querySelectorAll(".painel").forEach(function (p) {
    p.classList.toggle("is-active", p.id === painelId);
  });

  // Marcar .menu-item correspondente como ativo
  document.querySelectorAll(".menu-item[data-painel]").forEach(function (item) {
    const ativo = item.getAttribute("data-painel") === painelId;
    item.classList.toggle("is-active", ativo);
    
    // Abrir o grupo do menu correspondente
    if (ativo) {
      const grupo = item.closest(".menu-grupo");
      if (grupo) {
        grupo.classList.add("is-open");
      }
    }
  });

  // Remover body.menu-aberto (para celular)
  document.body.classList.remove("menu-aberto");

  // Rolar para o alvo ou topo
  if (alvoId) {
    const alvo = document.getElementById(alvoId);
    if (alvo) {
      alvo.scrollIntoView({ behavior: "smooth" });
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  } else {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // Guardar em location.hash
  try {
    location.hash = painelId;
  } catch (_) {}
}

document.addEventListener("DOMContentLoaded", function () {
  // Criar fundo escuro para o menu no celular se não existir
  if (!document.querySelector(".menu-fundo")) {
    const fundo = el("div", "menu-fundo");
    fundo.addEventListener("click", function () {
      document.body.classList.remove("menu-aberto");
    });
    document.body.appendChild(fundo);
  }

  // Cliques em itens do menu lateral
  document.querySelectorAll(".menu-item[data-painel]").forEach(function (item) {
    item.addEventListener("click", function () {
      const painelId = item.getAttribute("data-painel");
      irPara(painelId);
    });
  });

  // Alternar grupos do menu lateral (.menu-grupo-titulo)
  document.querySelectorAll(".menu-grupo-titulo").forEach(function (titulo) {
    titulo.addEventListener("click", function () {
      const grupo = titulo.closest(".menu-grupo");
      if (grupo) {
        grupo.classList.toggle("is-open");
      }
    });
  });

  // Botão do menu no celular (#btn-menu)
  const btnMenu = document.getElementById("btn-menu");
  if (btnMenu) {
    btnMenu.addEventListener("click", function () {
      document.body.classList.toggle("menu-aberto");
    });
  }

  // Clique fora do menu no celular fecha o menu
  document.addEventListener("click", function (e) {
    if (document.body.classList.contains("menu-aberto")) {
      const lateral = document.querySelector(".lateral");
      const btnM = document.getElementById("btn-menu");
      if (lateral && !lateral.contains(e.target) && btnM && !btnM.contains(e.target)) {
        document.body.classList.remove("menu-aberto");
      }
    }
  });

  // Lightbox fechar
  const lbFechar = document.getElementById("lightbox-fechar");
  const lb = document.getElementById("lightbox");
  if (lbFechar) {
    lbFechar.addEventListener("click", fecharLightbox);
  }
  if (lb) {
    lb.addEventListener("click", function (e) {
      if (e.target === lb) fecharLightbox();
    });
  }
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") fecharLightbox();
  });

  // Checkbox de mostrar excluídos nos encartes
  const chkExcluidos = document.getElementById("mostrar-excluidos");
  if (chkExcluidos) {
    chkExcluidos.addEventListener("change", function () {
      montarEncartes();
    });
  }

  // Ao montar, verificar location.hash
  try {
    const hash = location.hash.replace("#", "");
    if (hash && document.getElementById(hash)) {
      irPara(hash);
    }
  } catch (_) {}
});


/* ==========================================================================
   2. function montarUI()
   ================================================================          */
let _quemSouCarregado = false;

function montarUI() {
  montarPainelInicio();
  montarEncartes();
  ligarOfertasPend();
  atualizarBadges();
  if (!_quemSouCarregado) {
    _quemSouCarregado = true;
    quemSou();
  }
}


/* ==========================================================================
   3. montarPainelInicio()
   ================================================================          */
function montarPainelInicio() {
  // KPIs por evento em #painel-kpis
  const kpisBox = document.getElementById("painel-kpis");
  if (kpisBox) {
    kpisBox.innerHTML = "";
    const est = estadoCalc();
    const cfg = est.config;
    eventos().forEach(function (ev) {
      const c = el("div", "card");
      c.appendChild(el("h2", "", ev.nome + " — " + Calc.dataBR(ev.data)));
      const pessoas = Calc.participantesDoEvento(est.participantes, ev.id);
      const plano = Calc.planoEvento(est, ev, hoje());
      const pesos = pessoas.reduce(function (s, x) { return s + Calc.pesoRateio(x, cfg); }, 0);
      const rods = rodadasDoEvento(ev.id);
      const fechado = rods.reduce(function (s, r) { return s + (r.total || 0); }, 0);
      const box = el("div", "cartoes");
      
      kpi(box, pessoas.length, "Inscritos (" + pessoas.filter(function (x) { return Calc.norm(x.tipo) === "crianca"; }).length + " crianças)");
      kpi(box, Calc.fmtReais(plano.total), "Custo estimado total");
      kpi(box, pesos ? Calc.fmtReais(plano.total / pesos) : "—", "Por adulto (criança paga " + (Calc.num(cfg.rateio_crianca) * 100 || 50) + "%)");
      kpi(box, rods.length + " / " + Calc.fmtReais(fechado), "Rodadas fechadas / valor");
      const semPreco = plano.linhas.filter(function (l) { return l.fonte === "sem_preco"; }).length;
      kpi(box, semPreco, "Produtos sem preço");
      
      c.appendChild(box);
      kpisBox.appendChild(c);
    });
  }

  // Lista de pendências em #pendencias
  const pendenciasBox = document.getElementById("pendencias");
  if (pendenciasBox) {
    pendenciasBox.innerHTML = "";
    const listaPend = [];
    const est = estadoCalc();
    const hojeStr = hoje();

    // 1. Ofertas pendentes
    const ofertasPend = (A.d.Ofertas || []).filter(function (o) { return o.status === "pendente"; }).length;
    if (ofertasPend > 0) {
      listaPend.push({
        titulo: ofertasPend + " oferta(s) aguardando conferência",
        texto: "Confira os preços extraídos dos encartes para aprovar ou rejeitar.",
        alvo: "p-ofertas-pend",
        alerta: true
      });
    }

    // 2. Encartes com erro
    const encErro = (A.d.Encartes || []).filter(function (e) { return e.status === "erro"; }).length;
    if (encErro > 0) {
      listaPend.push({
        titulo: encErro + " encarte(s) com erro na leitura",
        texto: "Houve um problema ao ler o encarte. Tente ler de novo ou exclua.",
        alvo: "p-encartes",
        alerta: true
      });
    }

    // 3. Itens de cupom pendentes (A.d.Lancamentos status pendente)
    const lancPend = (A.d.Lancamentos || []).filter(function (l) { return l.status === "pendente"; }).length;
    if (lancPend > 0) {
      listaPend.push({
        titulo: lancPend + " item(ns) de cupom fiscal esperam sua confirmação",
        texto: "O computador leu o cupom. Confira produto, quantidade e valor e confirme.",
        alvo: "p-feitas",
        alerta: true
      });
    }

    // 4. Pessoas com grupo_sugerido e sem grupo_id
    const semGrupo = (A.d.Participantes || []).filter(function (x) { return x.grupo_sugerido && !x.grupo_id && Calc.norm(x.ativo) !== "nao"; }).length;
    if (semGrupo > 0) {
      listaPend.push({
        titulo: semGrupo + " pessoa(s) com sugestão de grupo",
        texto: "Clique em Criar grupos sugeridos para organizar todo mundo.",
        alvo: "p-participantes",
        alerta: true
      });
    }

    // 5. Por evento, produtos sem preço
    eventos().forEach(function (ev) {
      const plano = Calc.planoEvento(est, ev, hojeStr);
      const semPrecoLinhas = plano.linhas.filter(function (l) { return l.fonte === "sem_preco"; });
      if (semPrecoLinhas.length > 0) {
        listaPend.push({
          titulo: semPrecoLinhas.length + " produto(s) sem preço em " + ev.nome,
          texto: "Defina um preço para calcular o custo correto do evento.",
          alvo: "p-precos",
          acaoExtra: function () {
            const selEv = document.getElementById("precos-evento");
            if (selEv) {
              selEv.value = ev.id;
              if (typeof montarPrecos === "function") montarPrecos();
            }
          },
          alerta: true
        });
      }
    });

    // 6. Itens do Cardápio com ordem "900" e consumo vazio (criados por revisão automática)
    const cardapioRevisao = (A.d.Cardapio || []).filter(function (c) {
      return String(c.ordem) === "900" && (!c.consumo || String(c.consumo).trim() === "");
    }).length;
    if (cardapioRevisao > 0) {
      listaPend.push({
        titulo: cardapioRevisao + " item(ns) do cardápio gerados automaticamente",
        texto: "Defina quanto cada pessoa come por refeição nesses itens.",
        alvo: "p-cardapio",
        alerta: true
      });
    }

    // 7. Config().proximo_corte em até 3 dias sem Fechamento com data_corte igual
    const cfg = config();
    if (cfg.proximo_corte) {
      const dataCorte = new Date(cfg.proximo_corte);
      const hojeDate = new Date(hojeStr);
      const diffDias = (dataCorte - hojeDate) / (1000 * 60 * 60 * 24);
      if (diffDias >= 0 && diffDias <= 3) {
        const fechamentos = A.d.Fechamentos || [];
        const temFechamento = fechamentos.some(function (f) { return f.data_corte === cfg.proximo_corte; });
        if (!temFechamento) {
          listaPend.push({
            titulo: "Próximo corte de rodada em " + Calc.dataBR(cfg.proximo_corte) + " sem fechamento",
            texto: "Vá em Rodadas e Compras para fechar a rodada deste corte.",
            alvo: "p-rodadas",
            alerta: true
          });
        }
      }
    }

    // 8. Encartes na fila (pendente / processando) - informativos sem ação
    const encFila = (A.d.Encartes || []).filter(function (e) { return e.status === "pendente" || e.status === "processando"; }).length;
    if (encFila > 0) {
      listaPend.push({
        titulo: encFila + " encarte(s) na fila de leitura",
        texto: "Estes encartes aparecem aqui em até 10 minutos após o envio.",
        informativo: true
      });
    }

    if (listaPend.length === 0) {
      const okDiv = el("div", "pendencia-ok", "Tudo em dia ✔");
      pendenciasBox.appendChild(okDiv);
    } else {
      listaPend.forEach(function (p) {
        if (p.informativo) {
          const card = el("div", "pendencia pendencia-info");
          const textoDiv = el("div", "pendencia-texto");
          textoDiv.appendChild(el("div", "title", p.titulo));
          textoDiv.appendChild(el("div", "", p.texto));
          card.appendChild(textoDiv);
          pendenciasBox.appendChild(card);
        } else {
          const btn = el("button", "pendencia" + (p.alerta ? " pendencia-alerta" : ""));
          btn.type = "button";
          const textoDiv = el("div", "pendencia-texto");
          textoDiv.appendChild(el("div", "title", p.titulo));
          textoDiv.appendChild(el("div", "", p.texto));
          btn.appendChild(textoDiv);
          btn.appendChild(el("span", "pendencia-ir", "›"));
          
          btn.addEventListener("click", function () {
            if (p.acaoExtra) p.acaoExtra();
            irPara(p.alvo);
          });
          pendenciasBox.appendChild(btn);
        }
      });
    }
  }
}


/* ==========================================================================
   4. montarEncartes() e Lightbox
   ================================================================          */
function montarEncartes() {
  const grid = document.getElementById("encartes-grid");
  if (!grid) return;
  grid.innerHTML = "";

  const mostrarExcluidosEl = document.getElementById("mostrar-excluidos");
  const mostrarExcluidos = mostrarExcluidosEl ? mostrarExcluidosEl.checked : false;

  let encartes = (A.d.Encartes || []).slice().sort(function (a, b) {
    return (b.enviado_em || "").localeCompare(a.enviado_em || "");
  });

  if (!mostrarExcluidos) {
    encartes = encartes.filter(function (e) { return e.status !== "excluido"; });
  }

  if (encartes.length === 0) {
    grid.appendChild(el("p", "helper-text", "Nenhum encarte cadastrado."));
    return;
  }

  const statusAmigavel = {
    pendente: "Na fila",
    processando: "Lendo",
    extraido: "Lido",
    erro: "Erro",
    excluido: "Excluído"
  };

  const idsParaMiniatura = [];

  encartes.forEach(function (enc) {
    const card = el("div", "encarte-card");

    // Thumb / miniatura ou ícone
    let thumbEl;
    const isPdf = enc.nome_arquivo && enc.nome_arquivo.toLowerCase().endsWith(".pdf");
    if (isPdf) {
      thumbEl = el("button", "encarte-thumb", "📄 PDF");
      thumbEl.style.display = "flex";
      thumbEl.style.alignItems = "center";
      thumbEl.style.justifyContent = "center";
      thumbEl.style.fontSize = "2rem";
      thumbEl.style.background = "#e9ecef";
      thumbEl.style.border = "none";
      thumbEl.style.cursor = "pointer";
      thumbEl.addEventListener("click", function () {
        abrirLightbox(enc.id);
      });
    } else {
      thumbEl = el("button", "encarte-thumb", "carregando…");
      thumbEl.style.display = "flex";
      thumbEl.style.alignItems = "center";
      thumbEl.style.justifyContent = "center";
      thumbEl.style.background = "#e9ecef";
      thumbEl.style.border = "none";
      thumbEl.style.cursor = "pointer";
      thumbEl.id = "thumb-encarte-" + enc.id;
      if (enc.arquivo_id) {
        idsParaMiniatura.push(enc.id);
      }
      thumbEl.addEventListener("click", function () {
        abrirLightbox(enc.id);
      });
    }
    card.appendChild(thumbEl);

    // Info
    const info = el("div", "encarte-info");
    const tipoLabel = enc.modelo === "cupom" ? "Cupom fiscal" : "Encarte";
    const stTexto = statusAmigavel[enc.status] || enc.status;
    
    info.appendChild(el("span", "status status-" + enc.status, tipoLabel + " — " + stTexto));
    info.appendChild(el("div", "mt-sm", "Enviado em: " + (Calc.dataBR ? Calc.dataBR(enc.enviado_em) : enc.enviado_em)));
    info.appendChild(el("div", "", "Mercado: " + (enc.mercado_informado || "Não informado")));
    info.appendChild(el("div", "mini", "Por: " + (enc.enviado_por || "Desconhecido")));

    // Contar ofertas esperando conferência deste encarte
    const ofertasEsperando = (A.d.Ofertas || []).filter(function (o) {
      return String(o.encarte_id) === String(enc.id) && o.status === "pendente";
    }).length;
    info.appendChild(el("div", "helper-text mt-sm", ofertasEsperando + " oferta(s) esperando conferência"));

    card.appendChild(info);

    // Ações
    const acoes = el("div", "encarte-acoes");
    
    // Ver ofertas deste encarte
    const btnVer = el("button", "btn btn-outline btn-sm", "Ver ofertas");
    btnVer.type = "button";
    btnVer.addEventListener("click", function () {
      irPara("p-conferir", "conf-palco");
      const filtroInp = document.getElementById("filtro-encarte");
      if (filtroInp) {
        filtroInp.value = enc.id;
        aplicarFiltroOfertas();
      }
    });
    acoes.appendChild(btnVer);

    // Ler de novo (só erro/extraido)
    if (enc.status === "erro" || enc.status === "extraido") {
      const btnLer = el("button", "btn btn-secondary btn-sm", "Ler de novo");
      btnLer.type = "button";
      btnLer.addEventListener("click", async function () {
        carregando("Reprocessando encarte...");
        try {
          await post({ acao: "admin_reprocessar_encarte", id: enc.id });
          await recarregar();
          aviso("Encarte enviado para reprocessamento.", "info");
        } catch (e) {
          aviso(e.message, "error");
        } finally {
          pronto();
        }
      });
      acoes.appendChild(btnLer);
    }

    // Excluir encarte
    if (enc.status !== "excluido") {
      const btnExc = el("button", "btn btn-perigo btn-sm", "Excluir");
      btnExc.type = "button";
      btnExc.addEventListener("click", async function () {
        const msg = "Excluir este encarte e as " + ofertasEsperando + " oferta(s) pendente(s) que vieram dele? As ofertas já aprovadas continuam.";
        if (!confirm(msg)) return;
        carregando("Excluindo encarte...");
        try {
          const res = await post({ acao: "admin_excluir_encarte", id: enc.id });
          const qtdRemovidas = (res && res.removidas !== undefined) ? res.removidas : ofertasEsperando;
          await recarregar();
          aviso("Encarte excluído. " + qtdRemovidas + " oferta(s) pendente(s) foram removidas.", "info");
        } catch (e) {
          aviso(e.message, "error");
        } finally {
          pronto();
        }
      });
      acoes.appendChild(btnExc);
    }

    card.appendChild(acoes);
    grid.appendChild(card);
  });

  // Buscar miniaturas em lotes de 10
  if (idsParaMiniatura.length > 0) {
    carregarMiniaturasEmLotes(idsParaMiniatura);
  }
}

async function carregarMiniaturasEmLotes(ids) {
  const lotes = [];
  for (let i = 0; i < ids.length; i += 10) {
    lotes.push(ids.slice(i, i + 10));
  }

  for (const lote of lotes) {
    try {
      const resp = await post({ acao: "admin_miniaturas", ids: lote });
      if (resp && resp.miniaturas) {
        Object.keys(resp.miniaturas).forEach(function (id) {
          const dataUrl = resp.miniaturas[id];
          const btnThumb = document.getElementById("thumb-encarte-" + id);
          if (btnThumb && dataUrl) {
            btnThumb.innerHTML = "";
            const img = document.createElement("img");
            img.src = dataUrl;
            img.className = "encarte-thumb";
            img.alt = "Miniatura do encarte";
            btnThumb.appendChild(img);
          }
        });
      }
    } catch (_) {
      // Ignorar falhas nas miniaturas para não travar a UI
    }
  }
}

async function abrirLightbox(id) {
  carregando("Carregando arquivo...");
  try {
    const resp = await post({ acao: "admin_arquivo", id: id, tamanho: "inteiro" });
    pronto();
    if (!resp || !resp.base64) {
      return aviso("Arquivo não encontrado.", "error");
    }

    const mime = resp.mime || "";
    const isPdf = mime.includes("pdf") || (resp.nome_arquivo && resp.nome_arquivo.toLowerCase().endsWith(".pdf"));

    if (isPdf) {
      // Abrir PDF em nova aba com Blob URL
      const byteCharacters = atob(resp.base64);
      const byteNumbers = new Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
      }
      const byteArray = new Uint8Array(byteNumbers);
      const blob = new Blob([byteArray], { type: "application/pdf" });
      const blobUrl = URL.createObjectURL(blob);
      window.open(blobUrl, "_blank");
    } else {
      // Abrir imagem no lightbox
      const lb = document.getElementById("lightbox");
      const corpo = document.getElementById("lightbox-corpo");
      if (corpo) {
        corpo.innerHTML = "";
        const img = document.createElement("img");
        img.src = "data:" + (mime || "image/jpeg") + ";base64," + resp.base64;
        img.alt = "Encarte em tamanho real";
        corpo.appendChild(img);
      }
      if (lb) {
        lb.classList.add("is-open"); lb.classList.remove("hidden");
      }
    }
  } catch (e) {
    pronto();
    aviso(e.message || "Erro ao carregar arquivo.", "error");
  }
}

function fecharLightbox() {
  const lb = document.getElementById("lightbox");
  if (lb) {
    lb.classList.remove("is-open"); lb.classList.add("hidden");
  }
  const corpo = document.getElementById("lightbox-corpo");
  if (corpo) {
    corpo.innerHTML = "";
  }
}


/* ==========================================================================
   5. ligarOfertasPend()
   ================================================================          */
let _ofertasPendLigado = false;

function ligarOfertasPend() {
  if (_ofertasPendLigado) return;
  _ofertasPendLigado = true;

  const btnMarcarTodas = document.getElementById("btn-marcar-todas");
  const btnDesmarcar = document.getElementById("btn-desmarcar");
  const filtroEnc = document.getElementById("filtro-encarte");
  const btnLimparFiltro = document.getElementById("btn-limpar-filtro");

  if (btnMarcarTodas) {
    btnMarcarTodas.addEventListener("click", function () {
      const gradePendEl = document.getElementById("g-ofertas-pend");
      if (gradePendEl) {
        gradePendEl.querySelectorAll("input.sel").forEach(function (cb) {
          const tr = cb.closest("tr");
          if (!tr || !tr.classList.contains("hidden")) {
            cb.checked = true;
          }
        });
      }
    });
  }

  if (btnDesmarcar) {
    btnDesmarcar.addEventListener("click", function () {
      const gradePendEl = document.getElementById("g-ofertas-pend");
      if (gradePendEl) {
        gradePendEl.querySelectorAll("input.sel").forEach(function (cb) {
          cb.checked = false;
        });
      }
    });
  }

  if (filtroEnc) {
    filtroEnc.addEventListener("input", function () {
      aplicarFiltroOfertas();
    });
  }

  if (btnLimparFiltro) {
    btnLimparFiltro.addEventListener("click", function () {
      if (filtroEnc) {
        filtroEnc.value = "";
        aplicarFiltroOfertas();
      }
    });
  }
}

function aplicarFiltroOfertas() {
  const filtroInp = document.getElementById("filtro-encarte");
  const gradePendEl = document.getElementById("g-ofertas-pend");
  if (!gradePendEl) return;

  const q = filtroInp ? filtroInp.value.trim().toLowerCase() : "";
  const tbody = gradePendEl.querySelector("tbody");
  if (!tbody) return;

  Array.from(tbody.children).forEach(function (tr) {
    if (!q) {
      tr.classList.remove("hidden");
    } else {
      const textoTr = tr.textContent.toLowerCase();
      // Também podemos checar se o ID do encarte bate comtr._linha se existir
      const linhaObj = tr._linha || {};
      const encarteIdMatch = String(linhaObj.encarte_id || "").toLowerCase().includes(q);
      const match = textoTr.includes(q) || encarteIdMatch;
      tr.classList.toggle("hidden", !match);
    }
  });
}


/* ==========================================================================
   6. atualizarBadges()
   ================================================================          */
function atualizarBadges() {
  const est = A.d || {};

  // 1. Ofertas pendentes (#badge-p-ofertas-pend)
  const ofertasPend = (est.Ofertas || []).filter(function (o) { return o.status === "pendente"; }).length;
  setBadge("badge-p-ofertas-pend", ofertasPend);
  setBadge("badge-p-conferir", ofertasPend);

  // 2. Encartes (erro + fila) (#badge-p-encartes)
  const encFila = (est.Encartes || []).filter(function (e) { return e.status === "pendente" || e.status === "processando" || e.status === "erro"; }).length;
  setBadge("badge-p-encartes", encFila);

  // 3. Lançamentos pendentes (#badge-p-feitas)
  const lancPend = (est.Lancamentos || []).filter(function (l) { return l.status === "pendente"; }).length;
  setBadge("badge-p-feitas", lancPend);

  // 4. Painel - total de pendências com ação (#badge-p-painel)
  const semGrupo = (est.Participantes || []).filter(function (x) { return x.grupo_sugerido && !x.grupo_id && Calc.norm(x.ativo) !== "nao"; }).length;
  
  let semPrecoTotal = 0;
  if (typeof eventos === "function" && typeof estadoCalc === "function") {
    try {
      const estCalc = estadoCalc();
      eventos().forEach(function (ev) {
        const plano = Calc.planoEvento(estCalc, ev, hoje());
        semPrecoTotal += plano.linhas.filter(function (l) { return l.fonte === "sem_preco"; }).length;
      });
    } catch (_) {}
  }

  const cardapioRevisao = (est.Cardapio || []).filter(function (c) {
    return String(c.ordem) === "900" && (!c.consumo || String(c.consumo).trim() === "");
  }).length;

  const totalPendComAcao = ofertasPend + encFila + lancPend + semGrupo + semPrecoTotal + cardapioRevisao;
  setBadge("badge-p-painel", totalPendComAcao);
}

function setBadge(id, qtd) {
  const badge = document.getElementById(id);
  if (!badge) return;
  if (qtd > 0) {
    badge.textContent = qtd;
    badge.classList.remove("hidden");
  } else {
    badge.textContent = "";
    badge.classList.add("hidden");
  }
}


/* ==========================================================================
   7. quemSou()
   ================================================================          */
async function quemSou() {
  try {
    const res = await post({ acao: "admin_quem_sou" });
    if (res && res.nome) {
      A.mestre = res.mestre;
      if (typeof window.montarSenhas === "function") window.montarSenhas();
      const elQuem = document.getElementById("quem-sou");
      if (elQuem) {
        elQuem.textContent = "Entrou como: " + res.nome;
      }
    }
  } catch (_) {
    // Ignorar erro silenciosamente conforme contrato
  }
}
