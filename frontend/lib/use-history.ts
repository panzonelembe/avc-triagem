"use client"

import useSWR from "swr"
import { fetchHistory, type HistoryEntry } from "@/lib/avc"

export function useHistory() {
  const { data, error, isLoading, mutate } = useSWR<HistoryEntry[]>("avc-historico", fetchHistory, {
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
