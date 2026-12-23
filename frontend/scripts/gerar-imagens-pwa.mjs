// Gera as imagens da instalação da app (PWA) a partir da própria app:
//   public/screenshots/*.webp  capturas mostradas na janela "Instalar" (Chrome/Edge)
//   public/atalhos/*-192.png    ícones dos atalhos (carregar sem soltar no ícone)
//
// Uso (com a app a correr, de preferência a build de produção ligada a uma API):
//   node scripts/gerar-imagens-pwa.mjs http://127.0.0.1:3002/
// Variáveis opcionais: CHROMIUM (caminho do navegador), PORTA_CDP.
// Se mudar tamanhos ou nomes, atualize app/manifest.ts.

import { spawn } from "node:child_process"
import { mkdtempSync, mkdirSync, rmSync } from "node:fs"
import { writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..")
const URL_APP = process.argv[2] ?? "http://127.0.0.1:3000/"
const CHROMIUM = process.env.CHROMIUM ?? "/usr/bin/chromium"
const PORTA_CDP = Number(process.env.PORTA_CDP ?? 9355)
const COR_APP = "#0F3D3E"

const dormir = (ms) => new Promise((r) => setTimeout(r, ms))

// --- Ícones dos atalhos: glifos do lucide (os mesmos da interface) ---------
async function glifo(nome) {
  const { __iconNode } = await import(join(RAIZ, `node_modules/lucide-react/dist/esm/icons/${nome}.mjs`))
  const filhos = __iconNode
    .map(([tag, attrs]) => {
      const a = Object.entries(attrs)
        .filter(([k]) => k !== "key")
        .map(([k, v]) => `${k}="${v}"`)
        .join(" ")
      return `<${tag} ${a}/>`
    })
    .join("")
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${filhos}</svg>`
}
const ATALHOS = [
  ["avaliacao", "clipboard-plus"],
  ["historico", "history"],
  ["informacao", "book-open"],
]

// --- Ligação mínima ao Chromium (DevTools Protocol) ------------------------
const perfil = mkdtempSync(join(tmpdir(), "cuidaavc-imagens-"))
const chrome = spawn(
  CHROMIUM,
  ["--headless=new", `--remote-debugging-port=${PORTA_CDP}`, `--user-data-dir=${perfil}`, "--no-first-run", "--disable-gpu", "about:blank"],
  { stdio: "ignore" },
)
let ws
let seq = 0
const pendentes = new Map()
function cdp(method, params = {}) {
  const id = ++seq
  ws.send(JSON.stringify({ id, method, params }))
  return new Promise((resolve, reject) => pendentes.set(id, { resolve, reject }))
}
async function avaliar(expr) {
  const r = await cdp("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true })
  if (r.exceptionDetails) throw new Error(`${r.exceptionDetails.text} :: ${expr.slice(0, 120)}`)
  return r.result.value
}
async function esperar(expr, ms = 15000) {
  const fim = Date.now() + ms
  while (Date.now() < fim) {
    try {
      if (await avaliar(expr)) return true
    } catch {}
    await dormir(150)
  }
  throw new Error(`Tempo esgotado à espera de: ${expr}`)
}
async function guardar(caminho, formato, extra = {}) {
  const r = await cdp("Page.captureScreenshot", { format: formato, ...extra })
  mkdirSync(dirname(caminho), { recursive: true })
  await writeFile(caminho, Buffer.from(r.data, "base64"))
  console.log("  ✓", caminho.replace(`${RAIZ}/`, ""))
}

const clicar = (texto) =>
  avaliar(`(() => {
    const b = [...document.querySelectorAll('button,a,[role=radio]')].find(b =>
      (b.getAttribute('aria-label') ?? '').trim() === ${JSON.stringify(texto)} || b.textContent.trim() === ${JSON.stringify(texto)})
    if (!b) throw new Error('sem botão ' + ${JSON.stringify(texto)})
    b.click(); return true })()`)

async function abrirApp(largura, altura, escala, movel) {
  await cdp("Emulation.setDeviceMetricsOverride", { width: largura, height: altura, deviceScaleFactor: escala, mobile: movel })
  await cdp("Page.navigate", { url: URL_APP })
  await esperar(`document.readyState === 'complete' && !!document.querySelector('[data-guia=inicio-comecar]')`, 30000)
  await dormir(1800) // hidratação e animações de entrada
}

async function triagemDeEmergencia() {
  await clicar("Começar avaliação")
  await esperar(`!!document.querySelector('[data-guia=form-befast]')`)
  await dormir(700)
  await avaliar(`(() => {
    const g = [...document.querySelectorAll('[role=radiogroup]')].find(x => x.getAttribute('aria-label') === 'Face')
    ;[...g.querySelectorAll('[role=radio]')].find(x => x.textContent.trim() === 'Sim').click(); return true })()`)
  await dormir(600)
}

async function principal() {
  let lista
  for (let i = 0; i < 60; i++) {
    try {
      lista = await (await fetch(`http://127.0.0.1:${PORTA_CDP}/json/list`)).json()
      if (lista.find((t) => t.type === "page")) break
    } catch {}
    await dormir(200)
  }
  ws = new WebSocket(lista.find((t) => t.type === "page").webSocketDebuggerUrl)
  await new Promise((r) => ws.addEventListener("open", r, { once: true }))
  ws.addEventListener("message", (ev) => {
    const m = JSON.parse(ev.data)
    if (m.id && pendentes.has(m.id)) {
      const p = pendentes.get(m.id)
      pendentes.delete(m.id)
      m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result)
    }
  })
  await cdp("Page.enable")
  await cdp("Runtime.enable")

  console.log("Ícones dos atalhos:")
  await cdp("Emulation.setDeviceMetricsOverride", { width: 192, height: 192, deviceScaleFactor: 1, mobile: false })
  for (const [nome, icone] of ATALHOS) {
    const svg = await glifo(icone)
    await avaliar(`document.documentElement.innerHTML = ${JSON.stringify(
      `<body style="margin:0;width:192px;height:192px;display:flex;align-items:center;justify-content:center;background:${COR_APP}"><div style="width:92px;height:92px">${svg.replace("<svg ", '<svg width="92" height="92" ')}</div></body>`,
    )}; true`)
    await dormir(100)
    await guardar(join(RAIZ, `public/atalhos/${nome}-192.png`), "png", { clip: { x: 0, y: 0, width: 192, height: 192, scale: 1 } })
  }

  // Nas capturas a app aparece como instalada (sem o botão "Instalar") e sem
  // o ponto de novidade do guia.
  await cdp("Page.addScriptToEvaluateOnNewDocument", {
    source: `Object.defineProperty(Navigator.prototype, 'standalone', { get: () => true });
      try { localStorage.setItem('cuidaavc.guia.visto.v1', '1') } catch {}`,
  })

  for (const [tipo, largura, altura, escala, movel] of [
    ["telemovel", 390, 844, 2, true],
    ["computador", 1280, 800, 1, false],
  ]) {
    console.log(`Capturas (${tipo}, ${largura * escala}x${altura * escala}):`)
    await abrirApp(largura, altura, escala, movel)
    await guardar(join(RAIZ, `public/screenshots/${tipo}-inicio.webp`), "webp", { quality: 82 })
    await triagemDeEmergencia()
    if (tipo === "telemovel") {
      await avaliar(`scrollTo(0, 0); true`)
      await dormir(300)
      await guardar(join(RAIZ, `public/screenshots/${tipo}-formulario.webp`), "webp", { quality: 82 })
    }
    await clicar("Ver alerta de emergência agora")
    await esperar(`!!document.querySelector('[data-guia=res-ligar]')`, 30000)
    await dormir(1500)
    await avaliar(`scrollTo(0, 0); true`)
    await dormir(300)
    await guardar(join(RAIZ, `public/screenshots/${tipo}-resultado.webp`), "webp", { quality: 82 })
  }
}

principal()
  .then(() => console.log("Concluído."))
  .catch((e) => {
    console.error("ERRO:", e.message)
    process.exitCode = 1
  })
  .finally(() => {
    ws?.close()
    chrome.kill()
    setTimeout(() => rmSync(perfil, { recursive: true, force: true }), 500)
  })
