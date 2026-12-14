/**
 * comum.js — utilidades compartilhadas por index.html e admin.html
 * (fetch com timeout, leitura do JSON do Apps Script, letra ajustável, avisos).
 * Herdado do Amigo Secreto v3.
 */

// URL do App da Web do Apps Script (terminada em /exec). Troque depois de implantar.
const API_URL = "https://script.google.com/macros/s/AKfycbzsEh1jFKPwQPoHGxihbvek1IV_Oi6nb4C1YFI1qHXobSGdR8NSngz8YucK_SJ7bKzC/exec";
const TEMPO_LIMITE_MS = 45000;
const CHAVE_FONTE = "reveillon_fonte";

function el(tag, classe, texto) {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto !== undefined && texto !== null) e.textContent = texto;
  return e;
}

function $(id) { return document.getElementById(id); }

function aplicarFonte(escala) {
  const ok = ["normal", "large", "xlarge"].indexOf(escala) !== -1 ? escala : "normal";
  document.documentElement.classList.remove("font-normal", "font-large", "font-xlarge");
  document.documentElement.classList.add("font-" + ok);
  document.querySelectorAll(".a11y-btn").forEach(function (b) {
    const ativo = b.dataset.font === ok;
    b.classList.toggle("is-active", ativo);
    b.setAttribute("aria-pressed", ativo ? "true" : "false");
  });
  try { localStorage.setItem(CHAVE_FONTE, ok); } catch (_) {}
}

function iniciarFonte() {
  let salvo = "normal";
  try { salvo = localStorage.getItem(CHAVE_FONTE) || "normal"; } catch (_) {}
  aplicarFonte(salvo);
  document.querySelectorAll(".a11y-btn").forEach(function (b) {
    b.addEventListener("click", function () { aplicarFonte(b.dataset.font); });
  });
}

let acaoRepetir = null;
function aviso(msg, tipo, repetir) {
  const box = $("global-alert");
  $("global-alert-text").textContent = msg;
  box.className = "alert alert-" + (tipo || "error");
  box.classList.remove("hidden");
  acaoRepetir = repetir || null;
  $("btn-retry-load").classList.toggle("hidden", typeof repetir !== "function");
  window.scrollTo({ top: 0, behavior: "smooth" });
}
function esconderAviso() { $("global-alert").classList.add("hidden"); acaoRepetir = null; }
function carregando(txt) { $("global-loading-text").textContent = txt || "Carregando..."; $("global-loading").classList.remove("hidden"); }
function pronto() { $("global-loading").classList.add("hidden"); }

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

// text/plain evita o preflight CORS (OPTIONS), que o Apps Script não atende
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
