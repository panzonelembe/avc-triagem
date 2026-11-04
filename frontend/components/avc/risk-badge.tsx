import { getRiskConfig, type RiskLevel } from "@/lib/avc"

export function RiskBadge({ level }: { level: RiskLevel | string }) {
  const cfg = getRiskConfig(level)
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium"
      style={{ backgroundColor: cfg.soft, color: cfg.fg }}
    >
      <span className="size-2 rounded-full" style={{ backgroundColor: cfg.color }} aria-hidden />
      {cfg.short}
    </span>
  )
}
