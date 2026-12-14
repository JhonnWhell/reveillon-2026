/**
 * comum.js — utilidades compartilhadas por index.html e admin.html
 */

const API_URL = "https://script.google.com/macros/s/AKfycbzsEh1jFKPwQPoHGxihbvek1IV_Oi6nb4C1YFI1qHXobSGdR8NSngz8YucK_SJ7bKzC/exec";
const TEMPO_LIMITE_MS = 45000;
const CHAVE_FONTE_PX = "reveillon_fonte_px";

function el(tag, classe, texto) {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto !== undefined && texto !== null) e.textContent = texto;
  return e;
}

function $(id) { return document.getElementById(id); }

function aplicarFontePx(px) {
  const valor = Math.max(14, Math.min(30, Number(px) || 18));
  document.documentElement.style.setProperty("--fonte-base", valor + "px");
  const pct = Math.round((valor / 18) * 100) + "%";
  document.querySelectorAll(".fonte-valor").forEach(function (elVal) {
    elVal.textContent = pct;
  });
  try { localStorage.setItem(CHAVE_FONTE_PX, String(valor)); } catch (_) {}
}

function iniciarFonte() {
  let salvo = 18;
  try {
    const s = localStorage.getItem(CHAVE_FONTE_PX);
    if (s) salvo = Number(s);
  } catch (_) {}
  aplicarFontePx(salvo);

  document.querySelectorAll(".fonte-btn").forEach(function (b) {
    b.addEventListener("click", function () {
      let atual = 18;
      try {
        const s = localStorage.getItem(CHAVE_FONTE_PX);
        if (s) atual = Number(s);
      } catch (_) {}
      const acao = b.dataset.fonte;
      if (acao === "mais") atual += 2;
      else if (acao === "menos") atual -= 2;
      else if (acao === "padrao") atual = 18;
      aplicarFontePx(atual);
    });
  });
}

let acaoRepetir = null;
function aviso(msg, tipo, repetir) {
  const box = $("global-alert");
  if (!box) return;
  $("global-alert-text").textContent = msg;
  box.className = "alert alert-" + (tipo || "error");
  box.classList.remove("hidden");
  acaoRepetir = repetir || null;
  const btnRetry = $("btn-retry-load");
  if (btnRetry) btnRetry.classList.toggle("hidden", typeof repetir !== "function");
  window.scrollTo({ top: 0, behavior: "smooth" });
}
function esconderAviso() {
  const box = $("global-alert");
  if (box) box.classList.add("hidden");
  acaoRepetir = null;
}
function carregando(txt) {
  const l = $("global-loading");
  if (!l) return;
  $("global-loading-text").textContent = txt || "Carregando...";
  l.classList.remove("hidden");
}
function pronto() {
  const l = $("global-loading");
  if (l) l.classList.add("hidden");
}

function urlConfigurada() {
  if (!API_URL || API_URL.indexOf("COLE_AQUI") !== -1 || !/\/exec$/.test(API_URL)) {
    return "O site ainda não foi ligado à planilha: troque API_URL em comum.js pela URL /exec do Apps Script.";
  }
  return "";
}

async function buscarComLimite(url, opcoes) {
  const ctrl = new AbortController();
  const t = setTimeout(function () { ctrl.abort(); }, TEMPO_LIMITE_MS);
  try {
    return await fetch(url, Object.assign({}, opcoes || {}, { signal: ctrl.signal }));
  } catch (err) {
    if (err && err.name === "AbortError") throw new Error("A conexão demorou demais. Verifique sua internet e tente de novo.");
    throw new Error("Sem conexão com o servidor agora. Verifique sua internet e tente de novo.");
  } finally {
    clearTimeout(t);
  }
}

async function lerJson(resp) {
  const bruto = await resp.text();
  try { return JSON.parse(bruto); } catch (_) {
    if (bruto.indexOf("<!DOCTYPE") !== -1 || bruto.indexOf("accounts.google.com") !== -1) {
      throw new Error("A planilha pediu login. O organizador precisa implantar o Apps Script com 'Quem pode acessar: Qualquer pessoa' e usar a URL /exec.");
    }
    throw new Error("Resposta inesperada do servidor da planilha.");
  }
}

async function apiGet(params) {
  const erro = urlConfigurada();
  if (erro) throw new Error(erro);
  const q = new URLSearchParams(Object.assign({ t: Date.now() }, params || {}));
  const r = await buscarComLimite(API_URL + "?" + q.toString(), { method: "GET", redirect: "follow" });
  if (!r.ok) throw new Error("Erro de comunicação (" + r.status + ").");
  const j = await lerJson(r);
  if (!j.ok) throw new Error(j.erro || "Erro ao ler a planilha.");
  return j;
}

async function apiPost(corpo) {
  const erro = urlConfigurada();
  if (erro) throw new Error(erro);
  const r = await buscarComLimite(API_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(corpo),
    redirect: "follow"
  });
  if (!r.ok) throw new Error("Falha na comunicação com a planilha (" + r.status + ").");
  const j = await lerJson(r);
  if (!j.ok) throw new Error(j.erro || "Não foi possível salvar.");
  return j;
}

function baixarArquivo(nome, conteudo, tipo) {
  const blob = new Blob([conteudo], { type: tipo || "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

document.addEventListener("DOMContentLoaded", function () {
  iniciarFonte();
  const r = $("btn-retry-load");
  if (r) r.addEventListener("click", function () { if (acaoRepetir) acaoRepetir(); });
});
