"use client"

import { useEffect, useState } from "react"
import Image from "next/image"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"

const MESSAGES = [
  "A analisar os seus sintomas...",
  "A rever os sinais de emergência...",
  "A preparar o seu resultado...",
]

export function LoadingScreen() {
  const reduce = useReducedMotion()
  const [index, setIndex] = useState(0)

  useEffect(() => {
    if (reduce) return
    const id = setInterval(() => {
      setIndex((i) => (i + 1) % MESSAGES.length)
    }, 1400)
    return () => clearInterval(id)
  }, [reduce])

  return (
    <div className="flex min-h-[80svh] flex-col items-center justify-center gap-8 text-center">
      <Image
        src="/logo.svg"
        alt="CuidaAVC"
        width={96}
        height={91}
        className="size-24 object-contain"
        priority
      />
      <div className="h-6">
        <AnimatePresence mode="wait">
          <motion.p
            key={index}
            initial={reduce ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.4 }}
            className="text-lg font-medium text-foreground"
          >
            {MESSAGES[index]}
          </motion.p>
        </AnimatePresence>
      </div>
      <div className="flex gap-1.5" aria-hidden>
        {[0, 1, 2].map((i) => (
          <motion.span
            key={i}
            className="size-2 rounded-full bg-primary/60"
            animate={reduce ? undefined : { opacity: [0.3, 1, 0.3] }}
            transition={{ duration: 1.2, repeat: Number.POSITIVE_INFINITY, delay: i * 0.2 }}
          />
        ))}
      </div>
    </div>
  )
}
