// Corre frontend/lib/prever-local.ts (o cálculo offline real) em Node.
//
// Uso: node offline_harness.mjs <frontendDir> <outDir>
//   stdin:  JSON com uma lista de payloads
//   stdout: JSON com a lista de resultados de preverLocal()
//
// Transpila prever-local.ts e as suas dependências com o `typescript` do
// próprio frontend (sem bundler), reescrevendo os imports "@/lib/x" e "./x"
// para "./x.mjs" em <outDir>.
import fs from "node:fs"
import path from "node:path"
import { createRequire } from "node:module"
import { pathToFileURL } from "node:url"

const [frontendDir, outDir] = process.argv.slice(2)
if (!frontendDir || !outDir) {
  console.error("uso: node offline_harness.mjs <frontendDir> <outDir>")
  process.exit(2)
}

const ts = createRequire(path.join(frontendDir, "package.json"))("typescript")
const libDir = path.join(frontendDir, "lib")
const IMPORT_RE = /(\bfrom\s+|\bimport\s*\(\s*)(["'])(?:@\/lib\/|\.\/)([\w.-]+)\2/g
const feitos = new Set()

function fonte(nome) {
  for (const ext of [".ts", ".js"]) {
    const p = path.join(libDir, nome + ext)
    if (fs.existsSync(p)) return p
  }
  return null
}

function construir(nome) {
  if (feitos.has(nome)) return
  feitos.add(nome)
  const src = fonte(nome)
  if (!src) return
  let codigo = fs.readFileSync(src, "utf8")
  if (src.endsWith(".ts")) {
    codigo = ts.transpileModule(codigo, {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    }).outputText
  }
  const deps = []
  codigo = codigo.replace(IMPORT_RE, (_m, pre, q, mod) => {
    deps.push(mod)
    return `${pre}${q}./${mod}.mjs${q}`
  })
  fs.writeFileSync(path.join(outDir, `${nome}.mjs`), codigo)
  for (const d of deps) construir(d)
}

fs.mkdirSync(outDir, { recursive: true })
construir("prever-local")

const { preverLocal } = await import(pathToFileURL(path.join(outDir, "prever-local.mjs")).href)
const payloads = JSON.parse(fs.readFileSync(0, "utf8"))
const resultados = []
for (const p of payloads) resultados.push(await preverLocal(p))
process.stdout.write(JSON.stringify(resultados))
