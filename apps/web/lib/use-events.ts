"use client"

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react"

import {
  fetchEventById,
  fetchKnownEvents,
  parseEvents,
  readEventsServerSnapshot,
  readEventsSnapshot,
  subscribeEvents,
} from "@/lib/db"
import { getSupabaseClient, isSupabaseEnabled } from "@/lib/supabase"
import type { ExpenseEvent } from "@/types/expense"

export function useEvents() {
  const supabaseMode = isSupabaseEnabled()
  const raw = useSyncExternalStore(subscribeEvents, readEventsSnapshot, readEventsServerSnapshot)
  const [mounted, setMounted] = useState(false)
  const [remoteEvents, setRemoteEvents] = useState<ExpenseEvent[]>([])
  const [remoteReady, setRemoteReady] = useState(!supabaseMode)
  const [error, setError] = useState<string | null>(null)

  const loadRemote = useCallback(async () => {
    if (!supabaseMode) return
    try {
      const list = await fetchKnownEvents()
      setRemoteEvents(list)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : "โหลดข้อมูลไม่สำเร็จ")
    } finally {
      setRemoteReady(true)
    }
  }, [supabaseMode])

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!supabaseMode) return
    void loadRemote()

    const unsubscribe = subscribeEvents(() => {
      void loadRemote()
    })

    const supabase = getSupabaseClient()
    if (!supabase) return unsubscribe

    let timer: ReturnType<typeof setTimeout> | null = null
    const scheduleRefresh = () => {
      if (timer) clearTimeout(timer)
      timer = setTimeout(() => {
        void loadRemote()
      }, 150)
    }

    const channel = supabase
      .channel("hnp-events-list")
      .on("postgres_changes", { event: "*", schema: "public", table: "events" }, scheduleRefresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "members" }, scheduleRefresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "bills" }, scheduleRefresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "bill_items" }, scheduleRefresh)
      .subscribe()

    return () => {
      unsubscribe()
      if (timer) clearTimeout(timer)
      void supabase.removeChannel(channel)
    }
  }, [supabaseMode, loadRemote])

  const localEvents = useMemo(
    () => (!supabaseMode && mounted ? parseEvents(raw) : null),
    [supabaseMode, mounted, raw],
  )

  if (supabaseMode) {
    return {
      events: remoteReady ? remoteEvents : null,
      ready: mounted && remoteReady,
      error,
      isCloud: true,
    }
  }

  return {
    events: localEvents,
    ready: mounted,
    error: null,
    isCloud: false,
  }
}

export function useEvent(eventId: string) {
  const supabaseMode = isSupabaseEnabled()
  const raw = useSyncExternalStore(subscribeEvents, readEventsSnapshot, readEventsServerSnapshot)
  const [mounted, setMounted] = useState(false)
  const [remoteEvent, setRemoteEvent] = useState<ExpenseEvent | null>(null)
  const [remoteReady, setRemoteReady] = useState(!supabaseMode)
  const [error, setError] = useState<string | null>(null)

  const loadRemote = useCallback(async () => {
    if (!supabaseMode) return
    try {
      const item = await fetchEventById(eventId)
      setRemoteEvent(item)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : "โหลดข้อมูลวงไม่สำเร็จ")
    } finally {
      setRemoteReady(true)
    }
  }, [supabaseMode, eventId])

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!supabaseMode) return
    setRemoteReady(false)
    void loadRemote()

    const unsubscribe = subscribeEvents(() => {
      void loadRemote()
    })

    const supabase = getSupabaseClient()
    if (!supabase) return unsubscribe

    let timer: ReturnType<typeof setTimeout> | null = null
    const scheduleRefresh = () => {
      if (timer) clearTimeout(timer)
      timer = setTimeout(() => {
        void loadRemote()
      }, 150)
    }

    const channel = supabase
      .channel(`hnp-event-${eventId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "events", filter: `id=eq.${eventId}` },
        scheduleRefresh,
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "members", filter: `event_id=eq.${eventId}` },
        scheduleRefresh,
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "bills", filter: `event_id=eq.${eventId}` },
        scheduleRefresh,
      )
      .on("postgres_changes", { event: "*", schema: "public", table: "bill_items" }, scheduleRefresh)
      .subscribe()

    return () => {
      unsubscribe()
      if (timer) clearTimeout(timer)
      void supabase.removeChannel(channel)
    }
  }, [supabaseMode, eventId, loadRemote])

  const localEvent = useMemo(() => {
    if (supabaseMode || !mounted) return null
    return parseEvents(raw).find((item) => item.id === eventId) ?? null
  }, [supabaseMode, mounted, raw, eventId])

  if (supabaseMode) {
    return {
      event: remoteEvent,
      ready: mounted && remoteReady,
      error,
      isCloud: true,
    }
  }

  return {
    event: localEvent,
    ready: mounted,
    error: null,
    isCloud: false,
  }
}
