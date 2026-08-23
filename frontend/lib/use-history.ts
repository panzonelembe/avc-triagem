"use client"

import useSWR from "swr"
import { getAllAssessments } from "@/lib/local-history"
import type { HistoryEntry } from "./avc"

export function useHistory() {
  const { data, error, isLoading, mutate } = useSWR<HistoryEntry[]>("avc-local-history", getAllAssessments, {
    revalidateOnFocus: false,
    shouldRetryOnError: false,
  })

  const history = Array.isArray(data) ? data : []

  return {
    history,
    isLoading,
    error: error instanceof Error ? error : undefined,
    reload: () => mutate(),
  }
}
