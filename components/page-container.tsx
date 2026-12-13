"use client";
import { TopNavbar } from "@/app/(dashboard)/top-navbar";
import { useTableLayoutMode } from "@/context/table-layout-provider";
import { cn } from "@/lib/utils";
import { ComponentType, ReactNode } from "react";

interface PageContainerProps {
  children: ReactNode;
  className?: string;
  navbar?: ComponentType;
}

export default function PageContainer({
  children,
  className = "",
  navbar: Navbar = TopNavbar,
}: PageContainerProps) {
  const { isFixed } = useTableLayoutMode();

  return (
    <div
      className={cn(
        "theme-canvas page-container flex flex-col flex-1 min-h-0 overflow-hidden",
        className
      )}
    >
      <Navbar />
      <div
        data-page-scroll-container
        className={cn(
          "flex flex-col flex-1 min-h-0 p-4 pb-4",
          isFixed
            ? // The page fills the height and scrolls inside. A strip above it (`data-page-strip`,
              // such as the notice banners) keeps its own height.
              "overflow-hidden [&>*:not([data-page-strip])]:flex [&>*:not([data-page-strip])]:flex-col [&>*:not([data-page-strip])]:flex-1 [&>*:not([data-page-strip])]:min-h-0 [&>*:not([data-page-strip])]:overflow-auto [&>[data-page-strip]]:shrink-0"
            : "overflow-auto"
        )}
      >
        {children}
      </div>
    </div>
  );
}
