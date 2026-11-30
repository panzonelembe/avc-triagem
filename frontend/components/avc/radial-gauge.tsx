"use client"

import { useEffect, useState } from "react"
import { motion, useReducedMotion, animate } from "framer-motion"

export function RadialGauge({
  value,
  color,
  size = 160,
  label,
}: {
  value: number // 0..1 or 0..100
  color: string
  size?: number
  label?: string
}) {
  const reduce = useReducedMotion()
  const pct = value <= 1 ? value * 100 : value
  const clamped = Math.max(0, Math.min(100, pct))
  const stroke = 12
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const [display, setDisplay] = useState(reduce ? Math.round(clamped) : 0)

  useEffect(() => {
    if (reduce) {
      setDisplay(Math.round(clamped))
      return
    }
    const controls = animate(0, clamped, {
      duration: 1.2,
      ease: "easeOut",
      onUpdate: (v) => setDisplay(Math.round(v)),
    })
    return () => controls.stop()
  }, [clamped, reduce])

  const offset = circumference - (clamped / 100) * circumference

  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" role="img" aria-label={`Probabilidade ${Math.round(clamped)}%`}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--secondary)"
          strokeWidth={stroke}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: reduce ? offset : circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: reduce ? 0 : 1.2, ease: "easeOut" }}
        />
      </svg>
      <div className="absolute flex flex-col items-center">
        <span className={label ? "text-2xl font-semibold tabular-nums text-foreground" : "text-3xl font-semibold tabular-nums text-foreground"}>
          {label ?? `${display}%`}
        </span>
        <span className="text-xs text-muted-foreground">probabilidade</span>
      </div>
    </div>
  )
}
