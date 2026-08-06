import { jsPDF } from "jspdf"
import { type AssessmentResult, getRiskConfig } from "@/lib/avc"

const PRIORIDADE_LABEL: Record<string, string> = {
  critica: "Crítica",
  alta: "Alta",
  media: "Média",
}

/**
 * Builds a CuidaAVC assessment report as a jsPDF document.
 */
export function buildReportDoc(result: AssessmentResult): jsPDF {
  const doc = new jsPDF({ unit: "pt", format: "a4" })
  const pageWidth = doc.internal.pageSize.getWidth()
  const margin = 48
  const contentWidth = pageWidth - margin * 2
  let y = margin

  const line = (gap = 16) => {
    y += gap
  }

  // Header / logo
  doc.setFont("helvetica", "bold")
  doc.setFontSize(22)
  doc.setTextColor(15, 23, 42)
  doc.text("CuidaAVC", margin, y)

  doc.setFont("helvetica", "normal")
  doc.setFontSize(11)
  doc.setTextColor(37, 99, 235)
  doc.text("Smart Stroke Triage System", margin, y + 16)

  doc.setFontSize(10)
  doc.setTextColor(100, 116, 139)
  const now = new Intl.DateTimeFormat("pt-PT", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date())
  doc.text(`Relatório de avaliação · ${now}`, margin, y + 32)

  line(56)
  doc.setDrawColor(226, 232, 240)
  doc.line(margin, y, pageWidth - margin, y)
  line(28)

  // Result label
  const cfg = getRiskConfig(result.resultado_risco)
  doc.setFont("helvetica", "bold")
  doc.setFontSize(9)
  doc.setTextColor(100, 116, 139)
  doc.text("RESULTADO", margin, y)
  line(18)
  doc.setFontSize(18)
  doc.setTextColor(15, 23, 42)
  doc.text(cfg.label, margin, y)
  line(24)

  // Message
  doc.setFont("helvetica", "normal")
  doc.setFontSize(11)
  doc.setTextColor(51, 65, 85)
  const msgLines = doc.splitTextToSize(result.mensagem ?? "", contentWidth)
  doc.text(msgLines, margin, y)
  line(msgLines.length * 15 + 12)

  if (typeof result.probabilidade === "number") {
    doc.setFontSize(10)
    doc.setTextColor(100, 116, 139)
    doc.text(`Probabilidade estimada: ${Math.round(result.probabilidade * 100)}%`, margin, y)
    line(24)
  }

  // Fatores contribuintes
  if (result.fatores_contribuintes && result.fatores_contribuintes.length > 0) {
    doc.setFont("helvetica", "bold")
    doc.setFontSize(9)
    doc.setTextColor(100, 116, 139)
    doc.text("FATORES CONTRIBUINTES", margin, y)
    line(16)
    doc.setFont("helvetica", "normal")
    doc.setFontSize(11)
    doc.setTextColor(51, 65, 85)
    for (const fator of result.fatores_contribuintes) {
      doc.text(`•  ${fator}`, margin, y)
      line(16)
    }
    line(10)
  }

  // Emergency contact
  if (result.emergencia_contacto) {
    const ec = result.emergencia_contacto
    doc.setFillColor(254, 242, 242)
    const boxHeight = 78
    doc.setDrawColor(248, 113, 113)
    doc.roundedRect(margin, y, contentWidth, boxHeight, 8, 8, "FD")
    const boxPad = 14
    let by = y + 20
    doc.setFont("helvetica", "bold")
    doc.setFontSize(12)
    doc.setTextColor(153, 27, 27)
    doc.text(`Contacto de emergência: ${ec.servico} (${ec.numero})`, margin + boxPad, by)
    by += 18
    doc.setFont("helvetica", "normal")
    doc.setFontSize(10)
    doc.setTextColor(127, 29, 29)
    doc.text(`Prioridade: ${PRIORIDADE_LABEL[ec.prioridade] ?? ec.prioridade}`, margin + boxPad, by)
    by += 15
    const motivoLines = doc.splitTextToSize(ec.motivo ?? "", contentWidth - boxPad * 2)
    doc.text(motivoLines, margin + boxPad, by)
    line(boxHeight + 24)
  }

  // Disclaimer
  doc.setDrawColor(226, 232, 240)
  doc.line(margin, y, pageWidth - margin, y)
  line(20)
  doc.setFont("helvetica", "italic")
  doc.setFontSize(9)
  doc.setTextColor(100, 116, 139)
  const discLines = doc.splitTextToSize(result.disclaimer ?? "", contentWidth)
  doc.text(discLines, margin, y)

  return doc
}

export function reportFileName(): string {
  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-")
  return `relatorio-cuidaavc-${stamp}.pdf`
}
