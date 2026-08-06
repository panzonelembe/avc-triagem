"use client"

import type { LucideIcon } from "lucide-react"
import { motion, useReducedMotion } from "framer-motion"
import { Switch } from "@/components/ui/switch"
import { cn } from "@/lib/utils"

export function ToggleCard({
  icon: Icon,
  label,
  description,
  checked,
  onCheckedChange,
}: {
  icon: LucideIcon
  label: string
  description?: string
  checked: boolean
  onCheckedChange: (v: boolean) => void
}) {
  const reduce = useReducedMotion()

  return (
    <motion.button
      type="button"
      onClick={() => onCheckedChange(!checked)}
      aria-pressed={checked}
      whileTap={reduce ? undefined : { scale: 0.98 }}
      className={cn(
        "flex w-full items-center gap-4 rounded-2xl border bg-card p-4 text-left transition-colors outline-none",
        "focus-visible:ring-3 focus-visible:ring-ring/40",
        checked
          ? "border-primary/60 bg-accent shadow-sm"
          : "border-border hover:border-primary/30 hover:bg-accent/40",
      )}
    >
      <span
        className={cn(
          "flex size-11 shrink-0 items-center justify-center rounded-xl transition-colors",
          checked ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground",
        )}
      >
        <Icon className="size-5" aria-hidden />
      </span>
      <span className="flex-1">
        <span className="block font-medium text-card-foreground text-pretty">{label}</span>
        {description ? (
          <span className="mt-0.5 block text-sm text-muted-foreground text-pretty">{description}</span>
        ) : null}
      </span>
      <Switch checked={checked} onCheckedChange={onCheckedChange} tabIndex={-1} className="pointer-events-none" />
    </motion.button>
  )
}
