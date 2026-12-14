(function () {
  const ICONES = {
    'inscrever': '<path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path><rect x="8" y="2" width="8" height="4" rx="1" ry="1"></rect><path d="M10 12l2 2 4-4"></path>',
    'editar': '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>',
    'encarte': '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1-2-1z"></path><line x1="8" y1="7" x2="16" y2="7"></line><line x1="8" y1="11" x2="16" y2="11"></line><line x1="8" y1="15" x2="12" y2="15"></line>',
    'quem-vai': '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path>',
    'cardapio': '<path d="M18 2v6a3 3 0 0 1-3 3v10"></path><path d="M6 2v12a3 3 0 0 0 3 3v5"></path><line x1="6" y1="8" x2="18" y2="8"></line>',
    'carne': '<path d="M20.5 10.5a5.5 5.5 0 0 1-7.78-7.78l-7.79 7.79a5.5 5.5 0 1 0 7.78 7.78l7.79-7.79z"></path><circle cx="9" cy="15" r="1.5"></circle>',
    'fruta': '<path d="M12 20.5c-4.5 0-7.5-3-7.5-7.5 0-4.5 3-7.5 7.5-7.5s7.5 3 7.5 7.5c0 4.5-3 7.5-7.5 7.5z"></path><path d="M12 5.5V3"></path><path d="M14.5 4.5C14 3 13 2 11 2"></path>',
    'bebida': '<path d="M8 2h8l-1 9H9L8 2z"></path><path d="M12 11v9"></path><path d="M8 20h8"></path><path d="M5 6h14"></path>',
    'sobremesa': '<path d="M20 18H4a2 2 0 0 1-2-2v-2c0-3.3 2.7-6 6-6h8c3.3 0 6 2.7 6 6v2a2 2 0 0 1-2 2z"></path><path d="M12 4v4"></path><path d="M3 22h18"></path>',
    'acompanhamento': '<path d="M2 12h20"></path><path d="M5 12a7 7 0 0 0 14 0"></path><path d="M12 5V3"></path><path d="M9 6l-1-2"></path><path d="M15 6l1-2"></path>',
    'pessoas': '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path>',
    'grupo': '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path><path d="M12 3a4 4 0 0 1 0 8"></path>',
    'preco': '<line x1="12" y1="1" x2="12" y2="23"></line><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path>',
    'compras': '<circle cx="9" cy="21" r="1"></circle><circle cx="20" cy="21" r="1"></circle><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>',
    'rateio': '<rect x="4" y="2" width="16" height="20" rx="2" ry="2"></rect><line x1="8" y1="6" x2="16" y2="6"></line><line x1="8" y1="10" x2="10" y2="10"></line><line x1="14" y1="10" x2="16" y2="10"></line><line x1="8" y1="14" x2="10" y2="14"></line><line x1="14" y1="14" x2="16" y2="14"></line><line x1="8" y1="18" x2="10" y2="18"></line><line x1="14" y1="18" x2="16" y2="18"></line>',
    'config': '<circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path>',
    'exportar': '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line>',
    'historico': '<circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline>',
    'senha': '<rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path>',
    'cupom': '<path d="M21 4H3a2 2 0 0 0-2 2v3a2 2 0 0 0 2 2 2 2 0 0 1 2 2 2 2 0 0 1-2 2 2 2 0 0 0-2 2v3a2 2 0 0 0 2 2h18a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2 2 2 0 0 1-2-2 2 2 0 0 1 2-2 2 2 0 0 0 2-2V6a2 2 0 0 0-2-2z"></path>',
    'alerta': '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line>',
    'ok': '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline>',
    'info': '<circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line>',
    'fechar': '<line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line>',
    'menu': '<line x1="3" y1="12" x2="21" y2="12"></line><line x1="3" y1="6" x2="21" y2="6"></line><line x1="3" y1="18" x2="21" y2="18"></line>',
    'voltar': '<polyline points="15 18 9 12 15 6"></polyline>',
    'avancar': '<polyline points="9 18 15 12 9 6"></polyline>',
    'adicionar': '<line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line>',
    'lixeira': '<polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path><line x1="10" y1="11" x2="10" y2="17"></line><line x1="14" y1="11" x2="14" y2="17"></line>',
    'olho': '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle>',
    'sol': '<circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>',
    'lua': '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>',
    'auto': '<rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect><line x1="8" y1="21" x2="16" y2="21"></line><line x1="12" y1="17" x2="12" y2="21"></line>',
    'recarregar': '<polyline points="23 4 23 10 17 10"></polyline><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path>',
    'letra-menos': '<path d="M4 19l6-13 6 13"></path><line x1="6" y1="14" x2="14" y2="14"></line><line x1="18" y1="12" x2="22" y2="12"></line>',
    'letra-mais': '<path d="M4 19l6-13 6 13"></path><line x1="6" y1="14" x2="14" y2="14"></line><line x1="18" y1="10" x2="22" y2="10"></line><line x1="20" y1="8" x2="20" y2="12"></line>',
    'fogos': '<path d="M12 2v4m0 12v4M4.93 4.93l2.83 2.83m8.48 8.48l2.83 2.83M2 12h4m12 0h4M4.93 19.07l2.83-2.83m8.48-8.48l2.83-2.83"></path><circle cx="12" cy="12" r="3"></circle>',
    'inicio': '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline>',
    'taca': '<path d="M8 2h8"></path><path d="M12 11v10"></path><path d="M8 21h8"></path><path d="M5 3v5a7 7 0 0 0 14 0V3H5z"></path>'
  };

  function icone(nome, classe = '') {
    const conteudo = ICONES[nome] || ICONES['info'];
    const cls = `icone ${classe}`.trim();
    return `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${conteudo}</svg>`;
  }

  function processarElemento(el) {
    if (el.dataset.iconeProcessado === 'true') return;
    const nome = el.getAttribute('data-icone');
    if (!nome) return;
    const classeExtra = el.getAttribute('data-icone-classe') || '';
    const svgHTML = icone(nome, classeExtra);
    
    // Preserva classes originais do elemento exceto data-icone attributes
    const temp = document.createElement('div');
    temp.innerHTML = svgHTML;
    const svgEl = temp.firstElementChild;
    
    // Copia classes existentes no elemento hospedeiro para o SVG se desejado, ou substitui
    Array.from(el.classList).forEach(c => svgEl.classList.add(c));
    
    el.replaceWith(svgEl);
    svgEl.dataset.iconeProcessado = 'true';
  }

  function varrerDOM(raiz = document.body) {
    if (!raiz) return;
    const elementos = raiz.querySelectorAll('[data-icone]:not([data-icone-processado="true"])');
    elementos.forEach(processarElemento);
    if (raiz.matches && raiz.matches('[data-icone]:not([data-icone-processado="true"])')) {
      processarElemento(raiz);
    }
  }

  function atualizarMetaThemeColor(temaEfetivo) {
    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'theme-color';
      document.head.appendChild(meta);
    }
    meta.content = (temaEfetivo === 'escuro') ? '#0f1f3d' : '#f4f6fa';
  }

  function calcularTemaEfetivo(t) {
    if (t === 'auto') {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro';
    }
    return t;
  }

  function aplicarTema(t) {
    const temaValido = ['claro', 'escuro', 'auto'].includes(t) ? t : 'auto';
    document.documentElement.dataset.tema = temaValido;
    try {
      localStorage.setItem('reveillon_tema', temaValido);
    } catch (e) {}

    const efetivo = calcularTemaEfetivo(temaValido);
    atualizarMetaThemeColor(efetivo);

    document.querySelectorAll('.tema-btn').forEach(btn => {
      const btnTema = btn.getAttribute('data-tema');
      if (btnTema === temaValido) {
        btn.setAttribute('aria-pressed', 'true');
      } else {
        btn.setAttribute('aria-pressed', 'false');
      }
    });
  }

  function inicializarBotoesTema() {
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('.tema-btn');
      if (!btn) return;
      const t = btn.getAttribute('data-tema');
      if (t) {
        aplicarTema(t);
      }
    });
  }

  const mediaQueryAuto = window.matchMedia('(prefers-color-scheme: dark)');
  mediaQueryAuto.addEventListener('change', () => {
    const atual = document.documentElement.dataset.tema || 'auto';
    if (atual === 'auto') {
      aplicarTema('auto');
    }
  });

  document.addEventListener('DOMContentLoaded', () => {
    varrerDOM(document.body);
    inicializarBotoesTema();
    aplicarTema(document.documentElement.dataset.tema || "auto");  // marca o botão do tema salvo

    const observer = new MutationObserver((mutations) => {
      for (const mut of mutations) {
        if (mut.addedNodes && mut.addedNodes.length > 0) {
          mut.addedNodes.forEach(node => {
            if (node.nodeType === Node.ELEMENT_NODE) {
              varrerDOM(node);
            }
          });
        }
      }
    });

    observer.observe(document.body, { childList: true, subtree: true });
  });

  window.icone = icone;
  window.aplicarTema = aplicarTema;
})();
