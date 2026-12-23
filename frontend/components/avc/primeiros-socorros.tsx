import { HeartPulse } from "lucide-react"

/**
 * Primeiros socorros enquanto se espera o socorro, para suspeita de AVC.
 * Medidas gerais de leigo, sem doses nem procedimentos técnicos.
 */
const PASSOS_BASE = [
  "Anote a hora em que os sinais começaram, ou a última vez que a pessoa foi vista bem. A equipa médica vai precisar dela.",
  "Mantenha a pessoa calma e em repouso, deitada com a cabeça e os ombros ligeiramente elevados.",
  "Se estiver inconsciente mas a respirar, ou a vomitar, vire-a de lado (posição lateral de segurança).",
  "Não dê comida, água nem medicamentos, nem aspirina: pode não conseguir engolir e o AVC pode ser hemorrágico.",
  "Desaperte roupa justa e não a deixe sozinha.",
  "Junte os medicamentos que a pessoa toma, sobretudo anticoagulantes, para mostrar à equipa.",
  "Se deixar de respirar, siga as instruções do operador da emergência.",
]

const PASSO_CONVULSAO =
  "Durante uma convulsão: não a segure nem ponha nada na boca. Afaste objetos e proteja a cabeça."

export function PrimeirosSocorros({ comConvulsao = false }: { comConvulsao?: boolean }) {
  const passos = comConvulsao ? [PASSOS_BASE[0], PASSO_CONVULSAO, ...PASSOS_BASE.slice(1)] : PASSOS_BASE

  return (
    <section
      data-guia="res-primeiros-socorros"
      aria-labelledby="primeiros-socorros-titulo"
      className="rounded-2xl border-2 border-red-300 bg-red-50 p-4 text-red-950 shadow-sm"
    >
      <h2 id="primeiros-socorros-titulo" className="flex items-center gap-2 text-base font-bold">
        <HeartPulse className="size-5 shrink-0 text-red-700" aria-hidden />
        Primeiros socorros imediatos
      </h2>
      <p className="mt-1 text-xs text-red-900/80">Enquanto espera o socorro:</p>
      <ol className="mt-3 flex list-decimal flex-col gap-2 pl-5 text-sm leading-relaxed marker:font-semibold">
        {passos.map((passo) => (
          <li key={passo} className="text-pretty">
            {passo}
          </li>
        ))}
      </ol>
    </section>
  )
}
