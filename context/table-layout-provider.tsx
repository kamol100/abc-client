"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from "react";
import { useSafeProfile } from "@/context/app-provider";
import { readAccountStorage, writeAccountStorage } from "@/lib/account-storage";

export type TableLayoutMode = "fixed" | "full";

const STORAGE_KEY = "tableLayoutMode";
const DEFAULT_MODE: TableLayoutMode = "fixed";

interface TableLayoutContextValue {
  mode: TableLayoutMode;
  setMode: (mode: TableLayoutMode) => void;
  toggleMode: () => void;
  isFixed: boolean;
}

const TableLayoutContext = createContext<TableLayoutContextValue | null>(null);

export function useTableLayoutMode(): TableLayoutContextValue {
  const ctx = useContext(TableLayoutContext);
  if (!ctx)
    throw new Error(
      "useTableLayoutMode must be used within <TableLayoutProvider>"
    );
  return ctx;
}

function getStoredMode(accountId: string | number | null): TableLayoutMode {
  return readAccountStorage(STORAGE_KEY, accountId) === "full" ? "full" : DEFAULT_MODE;
}

export function TableLayoutProvider({ children }: PropsWithChildren) {
  const [mode, setModeState] = useState<TableLayoutMode>(DEFAULT_MODE);
  // The table width is the signed-in person's own: another account on this browser keeps its own.
  const accountId = useSafeProfile()?.profile?.id ?? null;

  useEffect(() => {
    setModeState(getStoredMode(accountId));
  }, [accountId]);

  const setMode = useCallback((next: TableLayoutMode) => {
    setModeState(next);
    writeAccountStorage(STORAGE_KEY, accountId, next);
  }, [accountId]);

  const toggleMode = useCallback(() => {
    setMode(mode === "fixed" ? "full" : "fixed");
  }, [mode, setMode]);

  const value = useMemo<TableLayoutContextValue>(
    () => ({ mode, setMode, toggleMode, isFixed: mode === "fixed" }),
    [mode, setMode, toggleMode]
  );

  return (
    <TableLayoutContext.Provider value={value}>
      {children}
    </TableLayoutContext.Provider>
  );
}
