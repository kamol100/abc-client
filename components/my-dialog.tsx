"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";
import {
  createContext,
  ReactNode,
  Suspense,
  useCallback,
  useContext,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import MyButton from "@/components/my-button";
import { Skeleton } from "@/components/ui/skeleton";

const DialogCloseContext = createContext<(() => void) | null>(null);

export function useMyDialogClose() {
  return useContext(DialogCloseContext);
}

/** Shown in the dialog body while code used by its content is still loading. */
function DialogBodyPlaceholder() {
  return (
    <div className="space-y-3 py-1" aria-busy="true">
      <Skeleton className="h-9 w-full" />
      <Skeleton className="h-9 w-full" />
      <Skeleton className="h-9 w-2/3" />
    </div>
  );
}

const sizeClasses = {
  sm: "sm:max-w-sm",
  md: "sm:max-w-[500px]",
  lg: "sm:max-w-lg",
  xl: "sm:max-w-xl",
  "2xl": "sm:max-w-2xl",
  "3xl": "sm:max-w-3xl",
  "4xl": "sm:max-w-4xl",
  "5xl": "sm:max-w-5xl",
  fullscreen: "max-w-[calc(100vw-2rem)] max-h-[calc(100vh-2rem)]",
} as const;

type DialogSize = keyof typeof sizeClasses;
type DialogVariant = "default" | "destructive";

interface MyDialogProps {
  title?: string;
  titleValues?: Record<string, string | number>;
  description?: string;
  children?: ReactNode;
  trigger?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  defaultOpen?: boolean;
  size?: DialogSize;
  variant?: DialogVariant;
  onConfirm?: () => void | Promise<void>;
  onCancel?: () => void;
  confirmText?: string;
  cancelText?: string;
  showFooter?: boolean;
  loading?: boolean;
  footer?:
    | ReactNode
    | ((props: { close: () => void; loading: boolean }) => ReactNode);
  headerAction?: ReactNode;
  /** Shown in the middle of the header, between the title and `headerAction` (wraps below on a phone). */
  headerCenter?: ReactNode;
  preventCloseOnLoading?: boolean;
  autoCloseOnSuccess?: boolean;
  contentClassName?: string;
}

export function MyDialog({
  title,
  titleValues,
  description,
  children,
  trigger,
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
  defaultOpen = false,
  size = "md",
  variant = "default",
  onConfirm,
  onCancel,
  confirmText,
  cancelText,
  showFooter,
  loading: externalLoading,
  footer,
  headerAction,
  headerCenter,
  preventCloseOnLoading = true,
  autoCloseOnSuccess = true,
  contentClassName,
}: MyDialogProps) {
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const [asyncLoading, setAsyncLoading] = useState(false);
  const { t } = useTranslation();

  const isControlled = controlledOpen !== undefined;
  const isOpen = isControlled ? controlledOpen : internalOpen;
  const isLoading = externalLoading ?? asyncLoading;

  const setOpen = useCallback(
    (value: boolean) => {
      if (preventCloseOnLoading && isLoading && !value) return;
      if (!isControlled) setInternalOpen(value);
      controlledOnOpenChange?.(value);
    },
    [isControlled, controlledOnOpenChange, preventCloseOnLoading, isLoading]
  );

  const close = useCallback(() => setOpen(false), [setOpen]);

  const handleConfirm = useCallback(async () => {
    if (!onConfirm || isLoading) return;

    try {
      const result = onConfirm();
      if (result instanceof Promise) {
        setAsyncLoading(true);
        await result;
      }
      if (autoCloseOnSuccess) close();
    } catch {
      // Error handling delegated to caller
    } finally {
      setAsyncLoading(false);
    }
  }, [onConfirm, isLoading, autoCloseOnSuccess, close]);

  const handleCancel = useCallback(() => {
    onCancel?.();
    close();
  }, [onCancel, close]);

  const hasActions = onConfirm || onCancel;
  const shouldShowFooter = showFooter ?? (hasActions || !!footer);

  return (
    <Dialog open={isOpen} onOpenChange={setOpen}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}

      <DialogContent
        className={cn(
          sizeClasses[size],
          "flex flex-col max-h-[90vh] gap-0",
          contentClassName
        )}
        onPointerDownOutside={(e) => {
          if (isLoading) {
            e.preventDefault();
            return;
          }
          const target = e.target as HTMLElement;
          if (
            target !== document.documentElement &&
            target !== document.body
          ) {
            e.preventDefault();
          }
        }}
        onInteractOutside={isLoading ? (e) => e.preventDefault() : undefined}
        onEscapeKeyDown={isLoading ? (e) => e.preventDefault() : undefined}
      >
        {(title || description || headerAction || headerCenter) && (
          <DialogHeader className="shrink-0 pb-4">
            {headerCenter ? (
              <div className="flex flex-wrap items-center gap-3 pr-8">
                <div className="min-w-0 flex-1 basis-40 space-y-1.5">
                  {title && <DialogTitle>{t(title, titleValues)}</DialogTitle>}
                  {description && (
                    <DialogDescription>{t(description)}</DialogDescription>
                  )}
                </div>
                <div className="shrink-0 print:hidden">{headerCenter}</div>
                <div className="flex flex-1 basis-40 justify-end print:hidden">{headerAction}</div>
              </div>
            ) : (
              <div className="flex items-start justify-between gap-3 pr-8">
                <div className="min-w-0 space-y-1.5">
                  {title && <DialogTitle>{t(title, titleValues)}</DialogTitle>}
                  {description && (
                    <DialogDescription>{t(description)}</DialogDescription>
                  )}
                </div>
                {headerAction && <div className="shrink-0 print:hidden">{headerAction}</div>}
              </div>
            )}
          </DialogHeader>
        )}

        {children && (
          <DialogCloseContext.Provider value={close}>
            <div className="flex-1 overflow-y-auto min-h-0 px-0.5">
              {/* Code that loads after the dialog opens (lazy fields) stops here. Without this boundary it
                  suspends one above the dialog: the page flashes, and a dialog opened from another dialog
                  (e.g. Pay from the client view modal) loses its place as the top layer and cannot be clicked. */}
              <Suspense fallback={<DialogBodyPlaceholder />}>{children}</Suspense>
            </div>
          </DialogCloseContext.Provider>
        )}

        {shouldShowFooter && (
          <DialogFooter className="shrink-0 border-t pt-4 mt-4 flex-row justify-between sm:flex-row sm:justify-between sm:space-x-0 gap-2">
            {typeof footer === "function"
              ? footer({ close, loading: isLoading })
              : (footer ?? (
                  <>
                    <MyButton
                      type="button"
                      variant="outline"
                      onClick={handleCancel}
                      disabled={isLoading}
                    >
                      {t(cancelText ?? "common.cancel")}
                    </MyButton>
                    {onConfirm && (
                      <MyButton
                        action="save"
                        onClick={handleConfirm}
                        disabled={isLoading}
                      >
                        {isLoading && (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        )}
                        {t(confirmText ?? "common.confirm")}
                      </MyButton>
                    )}
                  </>
                ))}
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
