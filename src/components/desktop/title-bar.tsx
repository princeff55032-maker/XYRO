"use client";

import { useState, useEffect } from "react";
import {
  Minus,
  Square,
  X,
  Search,
  Dumbbell,
  } from "lucide-react";

type ElectronApi = {
  minimize?: () => void;
  maximize?: () => void;
  close?: () => void;
};

declare global {
  interface Window {
    electronAPI?: ElectronApi;
  }
}

export function DesktopTitleBar({
  gymName,
  gymCode,
}: {
  gymName?: string;
  gymCode?: string;
}) {
  const [isElectron, setIsElectron] = useState(false);
  const [isMaximized, setIsMaximized] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined" && window.electronAPI) {
      window.setTimeout(() => setIsElectron(true), 0);
    }
  }, []);

  const handleMinimize = () => {
    if (typeof window !== "undefined" && window.electronAPI?.minimize) {
      window.electronAPI.minimize();
    }
  };

  const handleMaximize = () => {
    if (typeof window !== "undefined" && window.electronAPI?.maximize) {
      window.electronAPI.maximize();
      setIsMaximized(!isMaximized);
    }
  };

  const handleClose = () => {
    if (typeof window !== "undefined" && window.electronAPI?.close) {
      window.electronAPI.close();
    }
  };

  return (
    <header className="fixed inset-x-0 top-0 z-50 flex h-9 items-center justify-between border-b border-[#E5D9C5] bg-white/95 backdrop-blur-xl px-3 select-none text-xs font-medium text-[#33281E] shadow-sm">
      {/* Left: App Icon + App Name + Tenant Identifier */}
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-[4px] bg-[#8B5E34] text-white shadow-sm">
          <Dumbbell className="h-3 w-3" />
        </div>
        <span className="font-display font-bold text-xs text-[#33281E] tracking-tight truncate">
          XYRO Gym
        </span>
        <span className="text-[#E5D9C5] font-normal">|</span>
        <span className="truncate text-[11px] text-[#8B5E34] font-mono font-bold">
          {gymName ?? "Workspace"} ({gymCode ?? "XYRO-001"})
        </span>
      </div>

      {/* Center: Command Bar Quick Search */}
      <div className="hidden md:flex items-center gap-2 max-w-xs w-full mx-4">
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event("xyro:open-command-palette"))}
          className="flex h-6 w-full items-center justify-between rounded-md border border-[#E5D9C5] bg-[#F9F8F6] px-2.5 text-[11px] text-[#5C4D40] cursor-pointer hover:border-[#8B5E34] hover:bg-white transition-colors"
        >
          <span className="flex items-center gap-1.5 truncate">
            <Search className="h-3 w-3 shrink-0 text-[#8B5E34]" />
            <span className="truncate">Jump to any page…</span>
          </span>
          <kbd className="font-mono text-[10px] font-semibold text-[#5C4D40]">Ctrl K</kbd>
        </button>
      </div>

      {/* Right: Window Controls */}
      <div className="flex items-center gap-1">

        {/* Windows Standard Window Action Buttons (Electron only) */}
        {isElectron && (
          <div className="flex items-center -mr-3 h-9">
            <button
              type="button"
              onClick={handleMinimize}
              className="flex h-9 w-11 items-center justify-center text-[#5C4D40] transition-colors hover:bg-[#F3EFEA] hover:text-[#33281E] cursor-pointer"
              title="Minimize"
              aria-label="Minimize window"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleMaximize}
              className="flex h-9 w-11 items-center justify-center text-[#5C4D40] transition-colors hover:bg-[#F3EFEA] hover:text-[#33281E] cursor-pointer"
              title={isMaximized ? "Restore Down" : "Maximize"}
              aria-label={isMaximized ? "Restore window" : "Maximize window"}
            >
              <Square className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={handleClose}
              className="flex h-9 w-11 items-center justify-center text-[#5C4D40] transition-colors hover:bg-red-500 hover:text-white cursor-pointer"
              title="Close"
              aria-label="Close window"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
