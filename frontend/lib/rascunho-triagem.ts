/**
 * Rascunho do formulário de triagem em sessionStorage: se a pessoa tocar sem
 * querer em "Histórico" ou "Informação" a meio, não perde o que já marcou.
 *
 * Só guarda I/O em bruto; quem lê (sinais-screen) valida cada campo. É limpo
 * quando chega um resultado (page.tsx), ao "Sair" e ao "Começar de novo".
 */
const CHAVE = "cuidaavc.triagem.rascunho.v1"

export function lerRascunhoTriagem(): Record<string, unknown> | null {
  if (typeof window === "undefined") return null
  try {
    const bruto = window.sessionStorage.getItem(CHAVE)
    if (!bruto) return null
    const dados: unknown = JSON.parse(bruto)
    return dados && typeof dados === "object" && !Array.isArray(dados) ? (dados as Record<string, unknown>) : null
  } catch {
    return null
  }
}

export function guardarRascunhoTriagem(dados: object): void {
  if (typeof window === "undefined") return
  try {
    window.sessionStorage.setItem(CHAVE, JSON.stringify(dados))
  } catch {
    // Sem sessionStorage (modo privado restrito, quota): segue sem rascunho.
  }
}

export function limparRascunhoTriagem(): void {
  if (typeof window === "undefined") return
  try {
    window.sessionStorage.removeItem(CHAVE)
  } catch {}
}
