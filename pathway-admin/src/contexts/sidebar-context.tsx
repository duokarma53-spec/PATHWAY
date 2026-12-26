"use client"

import React, { createContext, useContext, useEffect, useState } from "react"

const COLLAPSED_STORAGE_KEY = "pathway_sidebar_collapsed"

interface SidebarContextType {
  isOpen: boolean
  setIsOpen: (open: boolean) => void
  isCollapsed: boolean
  setIsCollapsed: (collapsed: boolean) => void
  toggleCollapsed: () => void
}

const SidebarContext = createContext<SidebarContextType>({
  isOpen: false,
  setIsOpen: () => {},
  isCollapsed: false,
  setIsCollapsed: () => {},
  toggleCollapsed: () => {},
})

export function SidebarProvider({ children }: { children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(false)
  const [isCollapsed, setIsCollapsedState] = useState(false)

  useEffect(() => {
    try {
      if (localStorage.getItem(COLLAPSED_STORAGE_KEY) === "1") {
        setIsCollapsedState(true)
      }
    } catch {
      // ignore storage errors
    }
  }, [])

  const setIsCollapsed = React.useCallback((next: boolean) => {
    setIsCollapsedState(next)
    try {
      localStorage.setItem(COLLAPSED_STORAGE_KEY, next ? "1" : "0")
    } catch {
      // ignore storage errors
    }
  }, [])

  const toggleCollapsed = React.useCallback(() => {
    setIsCollapsed(!isCollapsed)
  }, [isCollapsed, setIsCollapsed])

  return (
    <SidebarContext.Provider
      value={{ isOpen, setIsOpen, isCollapsed, setIsCollapsed, toggleCollapsed }}
    >
      {children}
    </SidebarContext.Provider>
  )
}

export function useSidebar() {
  return useContext(SidebarContext)
}
