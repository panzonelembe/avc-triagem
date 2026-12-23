import { jsPDF } from "jspdf"
import { type AssessmentResult, getRiskConfig } from "@/lib/avc"
import { inicioRegistadoNeutro, janelaAplicavel } from "@/lib/janela-terapeutica"

const PRIORIDADE_LABEL: Record<string, string> = {
  critica: "Crítica",
  alta: "Alta",
  media: "Média",
}

const TAG_LABELS: Record<string, string> = {
  suspeita_hemorragica: "Suspeita hemorrágica",
  anticoagulacao: "Anticoagulação",
  sangramento_ativo: "Sangramento ativo",
  fora_da_janela: "Fora da janela",
  pediatrico: "Idade pediátrica",
}

type RGB = [number, number, number]

// RGB approximations of the app's risk tokens, used for the PDF banner.
const RISK_RGB: Record<string, { solid: RGB; soft: RGB; text: RGB }> = {
  baixo: { solid: [22, 163, 74], soft: [236, 253, 243], text: [21, 101, 52] },
  moderado: { solid: [202, 138, 4], soft: [254, 249, 231], text: [120, 83, 12] },
  alto: { solid: [234, 88, 12], soft: [255, 243, 235], text: [154, 52, 18] },
  emergencia_fast: { solid: [220, 38, 38], soft: [254, 242, 242], text: [153, 27, 27] },
}

const INK: RGB = [15, 23, 42]
const SLATE: RGB = [51, 65, 85]
const MUTED: RGB = [100, 116, 139]
const HAIRLINE: RGB = [226, 232, 240]

/**
 * Builds a CuidaAVC assessment report as a jsPDF document — a presentable,
 * clinical-adjacent layout with a risk-colored banner and clear sections.
 */
export function buildReportDoc(result: AssessmentResult): jsPDF {
  const doc = new jsPDF({ unit: "pt", format: "a4" })
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const margin = 48
  const contentWidth = pageWidth - margin * 2
  const cfg = getRiskConfig(result.resultado_risco)
  const risk = RISK_RGB[result.resultado_risco] ?? RISK_RGB.baixo

  let y = margin

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - margin) {
      doc.addPage()
      y = margin
    }
  }

  const sectionHeading = (label: string) => {
    ensureSpace(30)
    doc.setFont("helvetica", "bold")
    doc.setFontSize(9)
    doc.setTextColor(...MUTED)
    doc.text(label.toUpperCase(), margin, y)
    y += 16
  }

  const paragraph = (text: string, color: RGB = SLATE, fontSize = 11, lineGap = 15) => {
    if (!text) return
    doc.setFont("helvetica", "normal")
    doc.setFontSize(fontSize)
    doc.setTextColor(...color)
    const lines = doc.splitTextToSize(text, contentWidth) as string[]
    for (const ln of lines) {
      ensureSpace(lineGap)
      doc.text(ln, margin, y)
      y += lineGap
    }
  }

  const divider = (gap = 18) => {
    y += gap
    ensureSpace(1)
    doc.setDrawColor(...HAIRLINE)
    doc.line(margin, y, pageWidth - margin, y)
    y += gap
  }

  // ---- Header / wordmark ----
  doc.setFont("helvetica", "bold")
  doc.setFontSize(22)
  doc.setTextColor(...INK)
  doc.text("CuidaAVC", margin, y)

  doc.setFont("helvetica", "normal")
  doc.setFontSize(10)
  doc.setTextColor(...MUTED)
  doc.text("Smart Stroke Triage System", margin, y + 15)

  const now = new Intl.DateTimeFormat("pt-PT", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date())
  doc.setFontSize(9)
  doc.text(`Relatório de avaliação · ${now}`, margin, y + 30)
  y += 52

  // ---- Colored risk banner ----
  const bannerHeight = 56
  doc.setFillColor(...risk.solid)
  doc.roundedRect(margin, y, contentWidth, bannerHeight, 10, 10, "F")
  doc.setFont("helvetica", "bold")
  doc.setFontSize(9)
  doc.setTextColor(255, 255, 255)
  doc.text("RESULTADO DA TRIAGEM", margin + 18, y + 22)
  doc.setFontSize(18)
  doc.text(cfg.label, margin + 18, y + 44)
  if (typeof result.probabilidade === "number") {
    const pctText = `${Math.round(result.probabilidade * 100)}%`
    doc.setFontSize(20)
    doc.text(pctText, pageWidth - margin - 18, y + 38, { align: "right" })
    doc.setFontSize(8)
    doc.text("probabilidade", pageWidth - margin - 18, y + 50, { align: "right" })
  }
  y += bannerHeight + 26

  // ---- Recomendação ----
  sectionHeading("Recomendação")
  paragraph(result.mensagem ?? "")

  // ---- Janela terapêutica ----
  // Em baixo/moderado não há sinais agudos: só se regista a hora, sem
  // falar em trombólise/trombectomia (seria contraditório).
  if (result.janela_terapeutica?.mensagem && janelaAplicavel(result.resultado_risco)) {
    y += 8
    sectionHeading("Janela terapêutica")
    paragraph(result.janela_terapeutica.mensagem)
    if (result.janela_terapeutica.aviso) {
      paragraph(result.janela_terapeutica.aviso, MUTED, 10, 14)
    }
  } else {
    const inicioNeutro = inicioRegistadoNeutro(result.janela_terapeutica ?? null)
    if (inicioNeutro) {
      y += 8
      sectionHeading("Hora de início")
      paragraph(inicioNeutro)
      if (result.janela_terapeutica?.aviso) {
        paragraph(result.janela_terapeutica.aviso, MUTED, 10, 14)
      }
    }
  }

  // ---- Avisos clínicos ----
  const avisos: string[] = [
    result.aviso_terapeutico ?? "",
    result.aviso_pediatrico ?? "",
    result.sinais_alarme?.nota ?? "",
  ].filter(Boolean)
  if (avisos.length > 0) {
    y += 8
    sectionHeading("Avisos clínicos")
    for (const av of avisos) {
      paragraph(av)
    }
  }

  // ---- Tags ----
  if (Array.isArray(result.tags) && result.tags.length > 0) {
    y += 8
    sectionHeading("Etiquetas clínicas")
    paragraph(result.tags.map((t) => TAG_LABELS[t] ?? t).join(" · "), SLATE, 10, 14)
  }

  // ---- Porque este resultado? ----
  if (result.explicacao_narrativa) {
    y += 8
    sectionHeading("Porque este resultado?")
    paragraph(result.explicacao_narrativa)
  }

  // ---- Risco basal ----
  if (result.risco_basal && result.risco_basal.pontos > 0) {
    y += 8
    sectionHeading(`Risco basal (${result.risco_basal.pontos} pontos)`)
    if (Array.isArray(result.risco_basal.fatores) && result.risco_basal.fatores.length > 0) {
      paragraph(result.risco_basal.fatores.join(", "))
    }
    if (result.risco_basal.piso_aplicado) {
      paragraph(`Piso aplicado: ${result.risco_basal.piso_aplicado}`, MUTED, 10, 14)
    }
  }

  // ---- Sinais identificados ----
  if (result.fatores_contribuintes && result.fatores_contribuintes.length > 0) {
    y += 8
    sectionHeading("Sinais identificados")
    for (const fator of result.fatores_contribuintes) {
      ensureSpace(16)
      doc.setFont("helvetica", "normal")
      doc.setFontSize(11)
      doc.setTextColor(...SLATE)
      doc.text(`•  ${fator}`, margin, y)
      y += 16
    }
  }

  // ---- Outros sintomas reportados ----
  const fatores = result.fatores_contribuintes ?? []
  const outros = (result.sintomas_adicionais ?? []).filter((s) => !fatores.includes(s))
  if (outros.length > 0) {
    y += 8
    sectionHeading("Outros sintomas reportados")
    paragraph(outros.join(" · "), MUTED, 10, 14)
  }

  // ---- Fonte de avaliação ----
  y += 8
  sectionHeading("Método de avaliação")
  paragraph(
    result.fonte_alerta === "modelo_ml"
      ? "Inteligência Artificial (modelo preditivo)"
      : "Critério Clínico BE-FAST",
    SLATE,
    11,
    15,
  )

  // ---- Emergency contact ----
  if (result.emergencia_contacto) {
    const ec = result.emergencia_contacto
    y += 10
    const boxHeight = 74
    ensureSpace(boxHeight + 10)
    doc.setFillColor(...risk.soft)
    doc.setDrawColor(...risk.solid)
    doc.roundedRect(margin, y, contentWidth, boxHeight, 8, 8, "FD")
    const boxPad = 14
    let by = y + 22
    doc.setFont("helvetica", "bold")
    doc.setFontSize(12)
    doc.setTextColor(...risk.text)
    doc.text(`Contacto de emergência: ${ec.servico} (${ec.numero})`, margin + boxPad, by)
    by += 18
    doc.setFont("helvetica", "normal")
    doc.setFontSize(10)
    doc.text(`Prioridade: ${PRIORIDADE_LABEL[ec.prioridade] ?? ec.prioridade}`, margin + boxPad, by)
    by += 15
    const motivoLines = doc.splitTextToSize(ec.motivo ?? "", contentWidth - boxPad * 2) as string[]
    doc.text(motivoLines, margin + boxPad, by)
    y += boxHeight + 6
  }

  // ---- Disclaimer (bordered box) ----
  divider(18)
  if (result.disclaimer) {
    const discLines = doc.splitTextToSize(result.disclaimer, contentWidth - 28) as string[]
    const boxHeight = discLines.length * 13 + 28
    ensureSpace(boxHeight)
    doc.setFillColor(248, 250, 252)
    doc.setDrawColor(...HAIRLINE)
    doc.roundedRect(margin, y, contentWidth, boxHeight, 8, 8, "FD")
    doc.setFont("helvetica", "bold")
    doc.setFontSize(8)
    doc.setTextColor(...MUTED)
    doc.text("AVISO", margin + 14, y + 18)
    doc.setFont("helvetica", "italic")
    doc.setFontSize(9)
    doc.setTextColor(...MUTED)
    let dy = y + 32
    for (const ln of discLines) {
      doc.text(ln, margin + 14, dy)
      dy += 13
    }
  }

  return doc
}

export function reportFileName(): string {
  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-")
  return `relatorio-cuidaavc-${stamp}.pdf`
}
