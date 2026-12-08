"use client"

import { useEffect } from "react"
import { currentFirstTouchFields } from "@/lib/attribution"

export function AttributionCapture() {
  useEffect(() => {
    currentFirstTouchFields()
  }, [])
  return null
}
