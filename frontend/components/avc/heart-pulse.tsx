"use client"

import { motion, useReducedMotion } from "framer-motion"
import { HeartPulse } from "lucide-react"
import { cn } from "@/lib/utils"

export function BreathingHeart({
  className,
  iconClassName,
}: {
  className?: string
  iconClassName?: string
}) {
  const reduce = useReducedMotion()

  return (
    <div className={cn("relative flex items-center justify-center", className)}>
      {!reduce && (
        <>
          <motion.span
            aria-hidden
            className="absolute inset-0 rounded-full bg-primary/15"
            animate={{ scale: [1, 1.35, 1], opacity: [0.5, 0, 0.5] }}
            transition={{ duration: 3, repeat: Number.POSITIVE_INFINITY, ease: "easeInOut" }}
          />
          <motion.span
            aria-hidden
            className="absolute inset-2 rounded-full bg-primary/20"
            animate={{ scale: [1, 1.18, 1], opacity: [0.7, 0.2, 0.7] }}
            transition={{ duration: 3, repeat: Number.POSITIVE_INFINITY, ease: "easeInOut", delay: 0.15 }}
          />
        </>
      )}
      <motion.div
        className="relative flex items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm"
        style={{ width: "100%", height: "100%" }}
        animate={reduce ? undefined : { scale: [1, 1.06, 1] }}
        transition={{ duration: 3, repeat: Number.POSITIVE_INFINITY, ease: "easeInOut" }}
      >
        <HeartPulse className={cn("size-1/2", iconClassName)} strokeWidth={2.2} aria-hidden />
      </motion.div>
    </div>
  )
}
