/**
 * admin-extra.js — Painéis extras da área administrativa (Compras Feitas e Senhas)
 * JavaScript ES2017 puro, sem frameworks.
 */

function montarExtras() {
  montarFeitas();
  montarSenhas();
}

/* =========================================================================
   A) COMPRAS FEITAS (p-feitas)
   ========================================================================= */

function montarFeitas() {
  const painel = $("p-feitas");
  if (!painel) return;
  painel.innerHTML = "";

  // 1. #feitas-form: Formulário "Registrar compra"
  const cForm = el("div", "card");
  cForm.appendChild(el("h2", "", "Registrar compra"));
  
  const form = el("form");
  form.id = "feitas-form";

  // Evento
  const gEv = el("div", "form-group");
  gEv.appendChild(el("label", "field-label", "Evento"));
  const selEv = el("select", "text-input");
  selEv.id = "fc-evento-id";
  gEv.appendChild(selEv);
  form.appendChild(gEv);

  // Produto (Busca + Select filtrado)
  const gProd = el("div", "form-group");
  gProd.appendChild(el("label", "field-label", "Produto"));
  const inputBuscaProd = el("input", "text-input");
  inputBuscaProd.type = "text";
  inputBuscaProd.placeholder = "Digite para buscar produto...";
  inputBuscaProd.style.marginBottom = "var(--e1)";
  
  const selProd = el("select", "text-input");
  selProd.id = "fc-produto-id";
  
  gProd.appendChild(inputBuscaProd);
  gProd.appendChild(selProd);
  form.appendChild(gProd);

  // Preencher produtos no select
  function popularProdutos(filtro) {
    const atual = selProd.value;
    selProd.innerHTML = '<option value="">Selecione o produto...</option>';
    const produtos = (A.d && A.d.Produtos) ? A.d.Produtos : [];
    const normFiltro = Calc.norm(filtro || "");
    
    produtos.forEach(function(p) {
      if (Calc.norm(p.ativo) === "nao") return;
      const texto = p.nome + (p.base ? " (" + p.base + ")" : "");
      if (normFiltro && Calc.norm(texto).indexOf(normFiltro) === -1) return;
      
      const opt = el("option", "", texto);
      opt.value = p.id;
      opt._prod = p;
      selProd.appendChild(opt);
    });
    if (atual) selProd.value = atual;
  }
  popularProdutos();

  inputBuscaProd.addEventListener("input", function() {
    popularProdutos(inputBuscaProd.value);
  });

  // Campos Nome e Unidade (preenchidos automaticamente ou editáveis)
  const gNome = el("div", "form-group");
  gNome.appendChild(el("label", "field-label", "Nome do item na compra"));
  const inputNome = el("input", "text-input");
  inputNome.id = "fc-nome";
  gNome.appendChild(inputNome);
  form.appendChild(gNome);

  selProd.addEventListener("change", function() {
    const opt = selProd.selectedOptions[0];
    if (opt && opt._prod) {
      inputNome.value = opt._prod.nome || "";
      if (opt._prod.base) {
        selUnidade.value = opt._prod.base;
      }
    }
  });

  // Quantidade e Unidade
  const gQtdUn = el("div", "form-group");
  gQtdUn.style.display = "grid";
  gQtdUn.style.gridTemplateColumns = "1fr 1fr";
  gQtdUn.style.gap = "var(--e2)";

  const divQtd = el("div");
  divQtd.appendChild(el("label", "field-label", "Quantidade"));
  const inputQtd = el("input", "text-input");
  inputQtd.id = "fc-qtd";
  inputQtd.type = "text";
  inputQtd.placeholder = "Ex: 1,5 ou 2";
  divQtd.appendChild(inputQtd);
  gQtdUn.appendChild(divQtd);

  const divUn = el("div");
  divUn.appendChild(el("label", "field-label", "Unidade"));
  const selUnidade = el("select", "text-input");
  selUnidade.id = "fc-unidade";
  ["kg", "g", "l", "ml", "un"].forEach(function(u) {
    const o = el("option", "", u);
    o.value = u;
    selUnidade.appendChild(o);
  });
  divUn.appendChild(selUnidade);
  gQtdUn.appendChild(divUn);
  form.appendChild(gQtdUn);

  // Valor total R$
  const gValor = el("div", "form-group");
  gValor.appendChild(el("label", "field-label", "Valor pago total R$"));
  const inputValor = el("input", "text-input");
  inputValor.id = "fc-valor";
  inputValor.placeholder = "Ex: 45,90";
  gValor.appendChild(inputValor);
  form.appendChild(gValor);

  // Data
  const gData = el("div", "form-group");
  gData.appendChild(el("label", "field-label", "Data da compra"));
  const inputData = el("input", "text-input");
  inputData.type = "date";
  inputData.id = "fc-data";
  inputData.value = hoje();
  gData.appendChild(inputData);
  form.appendChild(gData);

  // Mercado
  const gMercado = el("div", "form-group");
  gMercado.appendChild(el("label", "field-label", "Mercado"));
  const inputMercado = el("input", "text-input");
  inputMercado.id = "fc-mercado";
  inputMercado.placeholder = "Ex: Supermercado Extra";
  gMercado.appendChild(inputMercado);
  form.appendChild(gMercado);

  // Quem comprou (input com datalist de grupos e participantes)
  const gQuem = el("div", "form-group");
  gQuem.appendChild(el("label", "field-label", "Quem comprou"));
  const inputQuem = el("input", "text-input");
  inputQuem.id = "fc-quem";
  inputQuem.setAttribute("list", "lista-grupos-participantes");
  const datalist = el("datalist");
  datalist.id = "lista-grupos-participantes";
  
  if (A.d && A.d.Grupos) {
    A.d.Grupos.forEach(function(g) {
      if (Calc.norm(g.ativo) !== "nao") {
        const o = el("option"); o.value = g.nome; datalist.appendChild(o);
      }
    });
  }
  if (A.d && A.d.Participantes) {
    A.d.Participantes.forEach(function(p) {
      if (Calc.norm(p.ativo) !== "nao") {
        const o = el("option"); o.value = p.nome; datalist.appendChild(o);
      }
    });
  }
  gQuem.appendChild(datalist);
  gQuem.appendChild(inputQuem);
  form.appendChild(gQuem);

  // Observação
  const gObs = el("div", "form-group");
  gObs.appendChild(el("label", "field-label", "Observação"));
  const inputObs = el("textarea", "textarea-input");
  inputObs.id = "fc-obs";
  inputObs.rows = 2;
  gObs.appendChild(inputObs);
  form.appendChild(gObs);

  // Botão Salvar
  const btnSalvar = el("button", "btn btn-success btn-full", "Salvar compra");
  btnSalvar.type = "submit";
  form.appendChild(btnSalvar);

  form.addEventListener("submit", async function(e) {
    e.preventDefault();
    const evento_id = selEv.value;
    const produto_id = selProd.value;
    const nome = inputNome.value.trim();
    const qtd = Calc.num(inputQtd.value);
    const unidade = selUnidade.value;
    const valor_total = Calc.num(inputValor.value);
    const data = inputData.value;
    const mercado = inputMercado.value.trim();
    const quem_comprou = inputQuem.value.trim();
    const obs = inputObs.value.trim();

    if (!evento_id) return aviso("Selecione o evento.", "error");
    if (!nome) return aviso("Informe o nome do item.", "error");
    if (!qtd) return aviso("Informe a quantidade.", "error");
    if (!valor_total && valor_total !== 0) return aviso("Informe o valor pago.", "error");

    carregando("Salvando compra...");
    try {
      await post({
        acao: "admin_lancar_compra",
        lancamento: {
          evento_id: evento_id,
          produto_id: produto_id,
          nome: nome,
          qtd: qtd,
          unidade: unidade,
          valor_total: valor_total,
          data: data,
          mercado: mercado,
          quem_comprou: quem_comprou,
          obs: obs
        }
      });
      aviso("Compra registrada.", "info");
      await recarregar();
    } catch (err) {
      aviso(err.message, "error");
    } finally {
      pronto();
    }
  });

  cForm.appendChild(form);
  painel.appendChild(cForm);

  // Preencher select de eventos do form
  setTimeout(function() {
    preencherSelectEventos("fc-evento-id");
  }, 50);


  // 2. #cupom-form: "Enviar cupom fiscal"
  const cCupom = el("div", "card");
  cCupom.appendChild(el("h2", "", "Enviar cupom fiscal"));
  
  const cupomForm = el("form");
  cupomForm.id = "cupom-form";

  const gFile = el("div", "form-group");
  gFile.appendChild(el("label", "field-label", "Arquivo do cupom (Foto ou PDF)"));
  const inputFile = el("input", "text-input");
  inputFile.type = "file";
  inputFile.accept = "image/*,application/pdf";
  gFile.appendChild(inputFile);
  cupomForm.appendChild(gFile);

  const gEvCupom = el("div", "form-group");
  gEvCupom.appendChild(el("label", "field-label", "Evento"));
  const selEvCupom = el("select", "text-input");
  selEvCupom.id = "cp-evento-id";
  gEvCupom.appendChild(selEvCupom);
  cupomForm.appendChild(gEvCupom);

  const gQuemCupom = el("div", "form-group");
  gQuemCupom.appendChild(el("label", "field-label", "Quem comprou"));
  const inputQuemCupom = el("input", "text-input");
  inputQuemCupom.setAttribute("list", "lista-grupos-participantes");
  gQuemCupom.appendChild(inputQuemCupom);
  cupomForm.appendChild(gQuemCupom);

  const gMercadoCupom = el("div", "form-group");
  gMercadoCupom.appendChild(el("label", "field-label", "Mercado"));
  const inputMercadoCupom = el("input", "text-input");
  gMercadoCupom.appendChild(inputMercadoCupom);
  cupomForm.appendChild(gMercadoCupom);

  const statusAndamento = el("div", "helper-text mt-sm");
  statusAndamento.id = "cupom-status";
  cupomForm.appendChild(statusAndamento);

  const btnCupom = el("button", "btn btn-primary btn-full mt-sm", "Enviar cupom");
  btnCupom.type = "submit";
  cupomForm.appendChild(btnCupom);

  cupomForm.addEventListener("submit", async function(e) {
    e.preventDefault();
    const file = inputFile.files[0];
    const evento_id = selEvCupom.value;
    const quem_comprou = inputQuemCupom.value.trim();
    const mercado = inputMercadoCupom.value.trim();

    if (!file) return aviso("Selecione um arquivo de imagem ou PDF.", "error");
    if (!evento_id) return aviso("Selecione o evento.", "error");

    statusAndamento.textContent = "Enviando...";
    statusAndamento.className = "helper-text mt-sm";

    try {
      let base64Data = "";
      let mime = file.type;
      let nomeArquivo = file.name;

      if (mime === "application/pdf") {
        if (file.size > 12 * 1024 * 1024) {
          throw new Error("PDF muito grande (máximo 12 MB).");
        }
        base64Data = await new Promise(function(resolve, reject) {
          const reader = new FileReader();
          reader.onload = function() {
            const res = reader.result;
            const idx = res.indexOf("base64,");
            resolve(idx !== -1 ? res.slice(idx + 7) : res);
          };
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
      } else {
        // Imagem: comprimir no navegador (lado maior 2200px, JPEG 0.85 via canvas)
        base64Data = await new Promise(function(resolve, reject) {
          const reader = new FileReader();
          reader.onload = function(evt) {
            const img = new Image();
            img.onload = function() {
              let w = img.width;
              let h = img.height;
              const maxLado = 2200;
              if (w > maxLado || h > maxLado) {
                if (w > h) {
                  h = Math.round((h * maxLado) / w);
                  w = maxLado;
                } else {
                  w = Math.round((w * maxLado) / h);
                  h = maxLado;
                }
              }
              const canvas = document.createElement("canvas");
              canvas.width = w;
              canvas.height = h;
              const ctx = canvas.getContext("2d");
              ctx.drawImage(img, 0, 0, w, h);
              const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
              const idx = dataUrl.indexOf("base64,");
              resolve(idx !== -1 ? dataUrl.slice(idx + 7) : dataUrl);
            };
            img.onerror = reject;
            img.src = evt.target.result;
          };
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
        mime = "image/jpeg";
      }

      await post({
        acao: "admin_enviar_cupom",
        nome_arquivo: nomeArquivo,
        mime: mime,
        base64: base64Data,
        mercado: mercado,
        quem: "admin",
        evento_id: evento_id,
        quem_comprou: quem_comprou
      });

      statusAndamento.textContent = "Recebido! O computador lê em até 10 minutos e os itens aparecem abaixo para conferir.";
      statusAndamento.className = "success-card mt-sm";
      inputFile.value = "";
      await recarregar();
    } catch (err) {
      statusAndamento.textContent = "Erro: " + err.message;
      statusAndamento.className = "alert alert-error mt-sm";
    }
  });

  cCupom.appendChild(cupomForm);
  painel.appendChild(cCupom);

  setTimeout(function() {
    preencherSelectEventos("cp-evento-id");
  }, 50);


  // 3. #feitas-pend: Itens de cupom para conferir
  const cPend = el("div", "card");
  cPend.id = "feitas-pend";
  painel.appendChild(cPend);  // precisa estar na página antes do grade()
  cPend.appendChild(el("h2", "", "Itens de cupom para conferir"));

  const lancamentos = (A.d && A.d.Lancamentos) ? A.d.Lancamentos : [];
  const pendentes = lancamentos.filter(function(l) { return Calc.norm(l.status) === "pendente"; });

  if (!pendentes.length) {
    cPend.appendChild(el("p", "helper-text", "Nada para conferir."));
  } else {
    const barraBtns = el("div", "barra");
    const bConf = el("button", "btn btn-success btn-sm", "Confirmar marcados");
    const bDesc = el("button", "btn btn-perigo btn-sm", "Descartar marcados");
    bConf.type = "button";
    bDesc.type = "button";
    barraBtns.appendChild(bConf);
    barraBtns.appendChild(bDesc);
    cPend.appendChild(barraBtns);

    const divGrade = el("div");
    divGrade.id = "feitas-pend-g";
    cPend.appendChild(divGrade);

    const prodsFunc = function() {
      return (A.d.Produtos || []).map(function(p) { return { v: p.id, t: p.nome }; });
    };

    const evsFunc = function() {
      return eventos().map(function(e) { return { v: e.id, t: e.nome }; });
    };

    A.gradeFeitas = grade("feitas-pend-g", "Lancamentos", pendentes, {
      colunas: ["data", "nome", "produto_id", "qtd", "unidade", "valor_total", "mercado", "quem_comprou", "evento_id", "cupom_id"],
      selects: { produto_id: prodsFunc, evento_id: evsFunc, unidade: ["kg", "g", "l", "ml", "un"] },
      selecionar: true,
      novaLinha: false,
      chave: "id"
    });

    const executarAcaoLote = async function(statusNovo) {
      if (!A.gradeFeitas || typeof A.gradeFeitas.marcadas !== "function") return;
      const selecionadas = A.gradeFeitas.marcadas();
      if (!selecionadas.length) return aviso("Nenhum item marcado.", "info");
      const ids = selecionadas.map(function(l) { return l.id; }).filter(Boolean);
      if (!ids.length) return aviso("Itens sem ID válido.", "error");

      carregando("Atualizando lançamentos...");
      try {
        await post({
          acao: "admin_confirmar_lancamentos",
          ids: ids,
          status: statusNovo
        });
        aviso("Lançamentos atualizados.", "info");
        await recarregar();
      } catch (err) {
        aviso(err.message, "error");
      } finally {
        pronto();
      }
    };

    bConf.addEventListener("click", function() { executarAcaoLote("confirmado"); });
    bDesc.addEventListener("click", function() { executarAcaoLote("descartado"); });
  }

  painel.appendChild(cPend);


  // 4. #feitas-resumo: Planejado x comprado
  const cResumo = el("div", "card");
  cResumo.id = "feitas-resumo";
  cResumo.appendChild(el("h2", "", "Planejado x Comprado"));

  const gSelResumo = el("div", "form-group");
  gSelResumo.appendChild(el("label", "field-label", "Evento"));
  const selResumoEv = el("select", "text-input");
  selResumoEv.id = "resumo-evento-id";
  gSelResumo.appendChild(selResumoEv);
  cResumo.appendChild(gSelResumo);

  const containerTabelaResumo = el("div");
  cResumo.appendChild(containerTabelaResumo);

  painel.appendChild(cResumo);

  setTimeout(function() {
    preencherSelectEventos("resumo-evento-id");
    atualizarResumoFeitas();
  }, 50);

  selResumoEv.addEventListener("change", atualizarResumoFeitas);

  function atualizarResumoFeitas() {
    containerTabelaResumo.innerHTML = "";
    const evId = selResumoEv.value;
    const ev = eventos().filter(function(e) { return e.id === evId; })[0];
    if (!ev) {
      containerTabelaResumo.appendChild(el("p", "helper-text", "Selecione um evento válido."));
      return;
    }

    const est = estadoCalc();
    const plano = Calc.planoEvento(est, ev, hoje());
    const lancamentosConfirmados = (A.d && A.d.Lancamentos) ? A.d.Lancamentos.filter(function(l) {
      return l.evento_id === evId && Calc.norm(l.status) === "confirmado";
    }) : [];

    // Mapear plano por produto_id
    const mapaPlano = {};
    (plano.linhas || []).forEach(function(l) {
      if (l.produto_id) {
        mapaPlano[l.produto_id] = {
          produto_id: l.produto_id,
          nome: l.nome,
          base: l.base || "un",
          planejado: l.qtd_compra || l.qtd || 0,
          valor_planejado: l.total || 0,
          comprado: 0,
          valor_pago: 0
        };
      }
    });

    // Outros itens comprados que não estão no plano
    const outrosLancamentos = [];

    lancamentosConfirmados.forEach(function(l) {
      const pId = l.produto_id;
      const qtdLida = Calc.num(l.qtd);
      const valLido = Calc.num(l.valor_total);
      
      if (pId && mapaPlano[pId]) {
        // Converter com Calc.paraBase se a unidade bater
        // converte para a base do plano (ex.: 500 g -> 0,5 kg); unidades que não convertem ficam como estão
        const pb = Calc.paraBase(qtdLida, l.unidade);
        const qtdConv = pb && pb.base === mapaPlano[pId].base ? pb.qtd : qtdLida;
        mapaPlano[pId].comprado += qtdConv;
        mapaPlano[pId].valor_pago += valLido;
      } else {
        outrosLancamentos.push(l);
      }
    });

    const linhasTabela = [];
    let totPlanoVal = 0;
    let totPagoVal = 0;

    Object.keys(mapaPlano).forEach(function(k) {
      const item = mapaPlano[k];
      const faltaSobra = item.comprado - item.planejado;
      totPlanoVal += item.valor_planejado;
      totPagoVal += item.valor_pago;

      linhasTabela.push({
        produto: item.nome,
        planejado: Calc.fmtQtd(item.planejado, item.base),
        comprado: Calc.fmtQtd(item.comprado, item.base),
        falta_sobra: faltaSobra < 0 ? "falta " + Calc.fmtQtd(-faltaSobra, item.base) : (faltaSobra > 0 ? "sobra " + Calc.fmtQtd(faltaSobra, item.base) : "ok"),
        valor_planejado: Calc.fmtReais(item.valor_planejado),
        valor_pago: Calc.fmtReais(item.valor_pago),
        diferenca: Calc.fmtReais(item.valor_pago - item.valor_planejado)
      });
    });

    // Linha Outros
    if (outrosLancamentos.length > 0) {
      let qtdOutros = 0;
      let valOutros = 0;
      outrosLancamentos.forEach(function(ol) {
        qtdOutros += Calc.num(ol.qtd);
        valOutros += Calc.num(ol.valor_total);
        totPagoVal += Calc.num(ol.valor_total);
      });
      linhasTabela.push({
        produto: "Outros (fora do plano)",
        planejado: "—",
        comprado: outrosLancamentos.map(function (ol) { return (ol.nome || "?") + " " + Calc.num(ol.qtd) + " " + (ol.unidade || ""); }).join("; "),
        falta_sobra: "—",
        valor_planejado: "—",
        valor_pago: Calc.fmtReais(valOutros),
        diferenca: "—"
      });
    }

    containerTabelaResumo.appendChild(tabelaSimples([
      { t: "Produto", f: function(l) { return l.produto; } },
      { t: "Planejado", num: true, f: function(l) { return l.planejado; } },
      { t: "Comprado", num: true, f: function(l) { return l.comprado; } },
      { t: "Falta/Sobra", num: true, f: function(l) { return l.falta_sobra; } },
      { t: "Valor planejado", num: true, f: function(l) { return l.valor_planejado; } },
      { t: "Valor pago", num: true, f: function(l) { return l.valor_pago; } },
      { t: "Diferença", num: true, f: function(l) { return l.diferenca; } }
    ], linhasTabela));

    const boxTot = el("div", "cartoes mt-md");
    kpi(boxTot, Calc.fmtReais(totPlanoVal), "Total planejado");
    kpi(boxTot, Calc.fmtReais(totPagoVal), "Total pago");
    kpi(boxTot, Calc.fmtReais(totPagoVal - totPlanoVal), "Diferença total");
    containerTabelaResumo.appendChild(boxTot);
  }


  // 5. #g-lancamentos: Grade de lançamentos confirmados e descartados
  const cG = el("div", "card");
  cG.appendChild(el("h2", "", "Histórico de lançamentos (conferidos)"));
  const divGLanc = el("div");
  divGLanc.id = "g-lancamentos";
  cG.appendChild(divGLanc);
  painel.appendChild(cG);

  const lancConfirmadosDescartados = lancamentos.filter(function(l) {
    const st = Calc.norm(l.status);
    return st === "confirmado" || st === "descartado";
  }).slice().reverse();

  const prodsFunc = function() {
    return (A.d.Produtos || []).map(function(p) { return { v: p.id, t: p.nome }; });
  };
  const evsFunc = function() {
    return eventos().map(function(e) { return { v: e.id, t: e.nome }; });
  };

  grade("g-lancamentos", "Lancamentos", lancConfirmadosDescartados, {
    colunas: ["id", "data", "evento_id", "produto_id", "nome", "qtd", "unidade", "valor_total", "mercado", "quem_comprou", "status", "obs"],
    selects: {
      status: ["pendente", "confirmado", "descartado"],
      evento_id: evsFunc,
      produto_id: prodsFunc,
      unidade: ["kg", "g", "l", "ml", "un"]
    },
    chave: "id"
  });
}


/* =========================================================================
   B) SENHAS (p-senhas)
   ========================================================================= */

function montarSenhas() {
  const painel = $("p-senhas");
  if (!painel) return;
  painel.innerHTML = "";

  // 1. #senha-minha: Trocar minha senha
  const cMinha = el("div", "card");
  cMinha.id = "senha-minha";
  cMinha.appendChild(el("h2", "", "Trocar minha senha"));

  if (A.mestre) {
    cMinha.appendChild(el("p", "helper-text", "Você entrou com a chave mestra. Ela se troca no Apps Script (Configurações do projeto → Propriedades do script → ADMIN_KEY)."));
  } else {
    const formMinha = el("form");
    
    const g1 = el("div", "form-group");
    g1.appendChild(el("label", "field-label", "Nova senha (mínimo 4 caracteres)"));
    const inpNova = el("input", "text-input");
    inpNova.type = "password";
    inpNova.id = "senha-nova";
    g1.appendChild(inpNova);
    formMinha.appendChild(g1);

    const g2 = el("div", "form-group");
    g2.appendChild(el("label", "field-label", "Confirmar nova senha"));
    const inpConf = el("input", "text-input");
    inpConf.type = "password";
    inpConf.id = "senha-conf";
    g2.appendChild(inpConf);
    formMinha.appendChild(g2);

    const btnTrocar = el("button", "btn btn-primary btn-full", "Atualizar senha");
    btnTrocar.type = "submit";
    formMinha.appendChild(btnTrocar);

    formMinha.addEventListener("submit", async function(e) {
      e.preventDefault();
      const s1 = inpNova.value.trim();
      const s2 = inpConf.value.trim();

      if (s1.length < 4) return aviso("A senha deve ter no mínimo 4 caracteres.", "error");
      if (s1 !== s2) return aviso("As senhas não conferem.", "error");

      carregando("Atualizando senha...");
      try {
        await post({ acao: "admin_trocar_minha_senha", senha_nova: s1 });
        A.chave = s1;
        try { sessionStorage.setItem("reveillon_admin", s1); } catch (_) {}
        aviso("Senha alterada com sucesso.", "info");
        inpNova.value = "";
        inpConf.value = "";
      } catch (err) {
        aviso(err.message, "error");
      } finally {
        pronto();
      }
    });

    cMinha.appendChild(formMinha);
  }
  painel.appendChild(cMinha);


  // 2. #senha-admins: Só se A.mestre
  if (A.mestre) {
    const cAdmins = el("div", "card");
    cAdmins.id = "senha-admins";
    cAdmins.appendChild(el("h2", "", "Gerenciar Administradores"));

    const divListaAdmins = el("div");
    cAdmins.appendChild(divListaAdmins);

    // Formulário Novo Administrador
    cAdmins.appendChild(el("h3", "mt-md", "Novo administrador"));
    const formNovoAdmin = el("form");

    const gn = el("div", "form-group");
    gn.appendChild(el("label", "field-label", "Nome do administrador"));
    const inpNomeAdm = el("input", "text-input");
    gn.appendChild(inpNomeAdm);
    formNovoAdmin.appendChild(gn);

    const gs = el("div", "form-group");
    gs.appendChild(el("label", "field-label", "Senha"));
    const inpSenhaAdm = el("input", "text-input");
    inpSenhaAdm.type = "password";
    gs.appendChild(inpSenhaAdm);
    formNovoAdmin.appendChild(gs);

    const btnNovo = el("button", "btn btn-success btn-full", "Adicionar administrador");
    btnNovo.type = "submit";
    formNovoAdmin.appendChild(btnNovo);

    formNovoAdmin.addEventListener("submit", async function(e) {
      e.preventDefault();
      const nome = inpNomeAdm.value.trim();
      const senha = inpSenhaAdm.value.trim();
      if (!nome || !senha) return aviso("Preencha nome e senha.", "error");

      carregando("Salvando administrador...");
      try {
        await post({
          acao: "admin_salvar_admin",
          admin: { nome: nome, senha: senha, ativo: "Sim" }
        });
        aviso("Administrador criado.", "info");
        inpNomeAdm.value = "";
        inpSenhaAdm.value = "";
        carregarListaAdmins();
      } catch (err) {
        aviso(err.message, "error");
      } finally {
        pronto();
      }
    });

    cAdmins.appendChild(formNovoAdmin);
    painel.appendChild(cAdmins);

    async function carregarListaAdmins() {
      divListaAdmins.innerHTML = "";
      carregando("Carregando administradores...");
      try {
        const res = await post({ acao: "admin_listar_admins" });
        const admins = (res && res.admins) ? res.admins : [];

        if (!admins.length) {
          divListaAdmins.appendChild(el("p", "helper-text", "Nenhum administrador cadastrado."));
          return;
        }

        const t = el("table", "grade");
        const th = el("tr");
        ["Nome", "Ativo", "Criado em", "Ações"].forEach(function(c) { th.appendChild(el("th", "", c)); });
        const thead = el("thead"); thead.appendChild(th); t.appendChild(thead);
        const tbody = el("tbody");

        admins.forEach(function(adm) {
          const tr = el("tr");
          tr.appendChild(el("td", "", adm.nome));
          tr.appendChild(el("td", "", adm.ativo || "Sim"));
          tr.appendChild(el("td", "", adm.criado_em || ""));

          const tdAcoes = el("td");
          const bSenha = el("button", "btn btn-outline btn-sm", "Nova senha");
          const bAtivo = el("button", "btn btn-outline btn-sm", (Calc.norm(adm.ativo) === "nao" ? "Ativar" : "Desativar"));
          bSenha.type = "button";
          bAtivo.type = "button";

          bSenha.addEventListener("click", async function() {
            const novaS = prompt("Digite a nova senha para " + adm.nome + ":");
            if (!novaS) return;
            carregando("Alterando senha...");
            try {
              await post({
                acao: "admin_salvar_admin",
                admin: { id: adm.id, nome: adm.nome, senha: novaS, ativo: adm.ativo || "Sim" }
              });
              aviso("Senha alterada.", "info");
              carregarListaAdmins();
            } catch (err) {
              aviso(err.message, "error");
            } finally {
              pronto();
            }
          });

        bAtivo.addEventListener("click", async function() {
            const novoAtivo = Calc.norm(adm.ativo) === "nao" ? "Sim" : "Nao";
            carregando("Atualizando status...");
            try {
              await post({
                acao: "admin_salvar_admin",
                admin: { id: adm.id, nome: adm.nome, ativo: novoAtivo }
              });
              aviso("Status atualizado.", "info");
              carregarListaAdmins();
            } catch (err) {
              aviso(err.message, "error");
            } finally {
              pronto();
            }
          });

          tdAcoes.appendChild(bSenha);
          tdAcoes.appendChild(bAtivo);
          tr.appendChild(tdAcoes);
          tbody.appendChild(tr);
        });

        t.appendChild(tbody);
        const wrap = el("div", "grade-wrap");
        wrap.appendChild(t);
        divListaAdmins.appendChild(wrap);
      } catch (err) {
        divListaAdmins.appendChild(el("p", "alert alert-error", "Erro ao carregar administradores: " + err.message));
      } finally {
        pronto();
      }
    }

    carregarListaAdmins();
  }


  // 3. #senha-participante: Senha de um participante
  const cPart = el("div", "card");
  cPart.id = "senha-participante";
  cPart.appendChild(el("h2", "", "Senha de um participante"));

  const formPart = el("form");

  const gP = el("div", "form-group");
  gP.appendChild(el("label", "field-label", "Participante"));
  const selPart = el("select", "text-input");
  selPart.id = "senha-part-id";
  
  if (A.d && A.d.Participantes) {
    A.d.Participantes.forEach(function(p) {
      if (Calc.norm(p.ativo) !== "nao") {
        const o = el("option", "", p.nome + (p.codigo ? " (código: " + p.codigo + ")" : ""));
        o.value = p.id;
        selPart.appendChild(o);
      }
    });
  }
  gP.appendChild(selPart);
  formPart.appendChild(gP);

  const gSP = el("div", "form-group");
  gSP.appendChild(el("label", "field-label", "Senha nova (opcional para apagar)"));
  const inpSenhaPart = el("input", "text-input");
  inpSenhaPart.type = "password";
  inpSenhaPart.id = "senha-part-nova";
  gSP.appendChild(inpSenhaPart);
  formPart.appendChild(gSP);

  const barraBts = el("div", "barra");
  const bDef = el("button", "btn btn-primary btn-sm", "Definir senha");
  const bApag = el("button", "btn btn-perigo btn-sm", "Apagar senha própria");
  bDef.type = "button";
  bApag.type = "button";
  barraBts.appendChild(bDef);
  barraBts.appendChild(bApag);
  formPart.appendChild(barraBts);

  formPart.appendChild(el("p", "helper-text mt-sm", "O código de 6 letras da pessoa continua valendo; ele aparece em Participantes."));

  const executarSenhaParticipante = async function(senhaValor) {
    const participante_id = selPart.value;
    if (!participante_id) return aviso("Selecione um participante.", "error");

    carregando("Salvando senha do participante...");
    try {
      await post({
        acao: "admin_definir_senha_participante",
        id: participante_id,
        senha_nova: senhaValor
      });
      aviso("Senha do participante atualizada.", "info");
      inpSenhaPart.value = "";
      await recarregar();
    } catch (err) {
      aviso(err.message, "error");
    } finally {
      pronto();
    }
  };

  bDef.addEventListener("click", function() {
    const s = inpSenhaPart.value.trim();
    if (!s) return aviso("Digite a senha nova.", "error");
    executarSenhaParticipante(s);
  });

  bApag.addEventListener("click", function() {
    if (confirm("Deseja apagar a senha própria deste participante?")) {
      executarSenhaParticipante("");
    }
  });

  cPart.appendChild(formPart);
  painel.appendChild(cPart);
}

// Exportar globalmente conforme contrato
window.montarSenhas = montarSenhas;
