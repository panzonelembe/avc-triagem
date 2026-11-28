export const CAMPOS_ALARME = ["cefaleia_subita_intensa", "perda_consciencia", "convulsao"] as const
export type CampoAlarme = (typeof CAMPOS_ALARME)[number]
const ROTULOS: Record<CampoAlarme, string> = {
  cefaleia_subita_intensa: "cefaleia súbita e intensa",
  perda_consciencia: "perda de consciência",
  convulsao: "convulsão",
}
export const NOTA_HEMORRAGICA = "Cefaleia súbita e intensa levanta suspeita de AVC hemorrágico - não é excluída por BE-FAST negativo."
export function alarmePositivo(d: Partial<Record<CampoAlarme, boolean>>): boolean { return CAMPOS_ALARME.some((c) => d[c] === true) }
export function sinaisPresentes(d: Partial<Record<CampoAlarme, boolean>>): string[] { return CAMPOS_ALARME.filter((c) => d[c] === true).map((c) => ROTULOS[c]) }
export function notaHemorragica(d: Partial<Record<CampoAlarme, boolean>>): string | null { return d.cefaleia_subita_intensa === true ? NOTA_HEMORRAGICA : null }

