"use client";

/**
 * The actions of one table row, drawn as the page's company setting says:
 * a ⋯ menu ("dropdown") or icon buttons ("icons", the first few, the rest under ⋯).
 *
 *   <RowActions
 *     actions={[
 *       { key: "edit", label: "zone.actions.edit", icon: Edit, href: `/zones/edit/${id}`, permitted: canEdit },
 *       { key: "pay", label: "invoice.actions.pay", icon: CreditCard, visible: isDue,
 *         dialog: (state) => <PayDialog invoice={invoice} {...state} /> },
 *       deleteRowAction({ api_url: `zones/${id}`, keys: "zones", permitted: canDelete }),
 *     ]}
 *   />
 *
 * Every action is listed once and works the same in both styles: permission,
 * row conditions, links, dialogs. The style comes from the table (DataTable
 * reads the page's setting); outside a configured table the `defaultStyle` prop applies.
 *
 * Dialogs: a row's dialog is mounted only while it is open (it mounts closed, then
 * opens, the same sequence as a dialog that was always there). A page of rows
 * therefore carries no dialogs until one is used, and each dialog still lives in
 * its own row, so it always sees the row's latest data.
 */

import { DotsHorizontalIcon } from "@radix-ui/react-icons";
import { Loader2, type LucideIcon } from "lucide-react";
import Link from "next/link";
import {
  createContext,
  Fragment,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import { useTranslation } from "react-i18next";
import MyButton from "@/components/my-button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import {
  ROW_ACTION_ICON_LIMIT,
  type RowActionsStyle,
} from "@/components/data-table/row-actions/row-actions-style";

export type RowDialogState = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/** Props a custom link element must accept (they are merged onto it). */
export type RowActionLinkProps = {
  className?: string;
  children: ReactNode;
  "aria-label"?: string;
};

export type RowAction = {
  /** Unique within the row. */
  key: string;
  /** Translation key: the menu text, and the icon button's tooltip and accessible name. */
  label: string;
  icon: LucideIcon;
  /**
   * The user's permission. False: never shown, and no room is kept for it.
   * Same for every row. Default true.
   */
  permitted?: boolean;
  /** This row's state allows it (e.g. "Pay" only while due). Default true. */
  visible?: boolean;
  /** Red, and placed last in the menu after a divider. */
  danger?: boolean;
  disabled?: boolean;
  /** Shows a spinner in place of the icon. */
  loading?: boolean;
  /** A page to go to. */
  href?: string;
  /** With `href`: open in a new tab. */
  newTab?: boolean;
  /** A link element of its own (e.g. one that opens a modal or drawer); props are merged onto it. */
  link?: (props: RowActionLinkProps) => ReactElement;
  /** Runs on click. */
  onSelect?: () => void;
  /** A dialog this action opens. Mounted only while open. */
  dialog?: (state: RowDialogState) => ReactNode;
  /**
   * With `dialog`: keep it in the tree after it closes. For a dialog that goes on working once
   * closed, e.g. Pay, which then shows the receipt and refreshes the list when the receipt closes.
   * It leaves when the row opens another dialog, or with the row.
   */
  keepMounted?: boolean;
  /** Icons style: a button with the icon and its text, for tables that show text buttons today. */
  showLabel?: boolean;
  /** Menu: a short note under the text, e.g. why the action is disabled. */
  hint?: ReactNode;
  /** Menu: stay open after this item is picked (e.g. while a switch is running). */
  keepMenuOpen?: boolean;
};

/** The style DataTable passes down from the page's setting. Null: no page setting. */
const RowActionsStyleContext = createContext<RowActionsStyle | null>(null);

export const RowActionsStyleProvider = RowActionsStyleContext.Provider;

/** Long enough for the close animation before the dialog leaves the tree. */
const DIALOG_UNMOUNT_DELAY_MS = 300;

/** opening: mounted closed, opens next frame · open · closing: closed, leaves after its animation. */
type DialogPhase = "opening" | "open" | "closing";

type OpenDialog = { key: string; phase: DialogPhase; seq: number };

/**
 * One open dialog per row; mounted closed, opened on the next frame, unmounted after closing
 * unless `stays(key)` says that dialog is kept.
 */
function useRowDialog(stays: (key: string) => boolean) {
  const [active, setActive] = useState<OpenDialog | null>(null);

  const openDialog = useCallback((key: string) => {
    setActive((current) => ({ key, phase: "opening", seq: (current?.seq ?? 0) + 1 }));
  }, []);

  const onOpenChange = useCallback((open: boolean) => {
    setActive((current) => (current ? { ...current, phase: open ? "open" : "closing" } : current));
  }, []);

  const seq = active?.seq;
  const phase = active?.phase;
  const kept = active ? stays(active.key) : false;

  useEffect(() => {
    if (seq === undefined) return;
    // Mounted closed → open on the next frame, so the dialog sees open go false → true.
    if (phase === "opening") {
      const frame = requestAnimationFrame(() => {
        setActive((current) => (current && current.seq === seq && current.phase === "opening" ? { ...current, phase: "open" } : current));
      });
      return () => cancelAnimationFrame(frame);
    }
    // Closed by the user → leave the tree once the close animation has run.
    if (phase === "closing" && !kept) {
      const timer = setTimeout(() => {
        setActive((current) => (current && current.seq === seq && current.phase === "closing" ? null : current));
      }, DIALOG_UNMOUNT_DELAY_MS);
      return () => clearTimeout(timer);
    }
  }, [seq, phase, kept]);

  return { active, openDialog, onOpenChange };
}

/**
 * Desktop room for N icon buttons (h-8 w-8, gap-1), so the column keeps its width
 * when rows show different actions and while the table loads.
 */
const ICON_SLOT_WIDTH: Record<number, string> = {
  1: "md:min-w-8",
  2: "md:min-w-[4.25rem]",
  3: "md:min-w-[6.5rem]",
  4: "md:min-w-[8.75rem]",
  5: "md:min-w-[11rem]",
  6: "md:min-w-[13.25rem]",
};

type RowActionsProps = {
  actions: RowAction[];
  /** Style when the table has no page setting (or the component is used outside a table). Default "dropdown". */
  defaultStyle?: RowActionsStyle;
  /**
   * Dropdown style: these actions also stay visible as icons next to ⋯
   * (e.g. the clients list keeps its quick "View").
   */
  pinned?: string[];
  /** Shown after the actions in both styles, e.g. a "locked" marker. Not an action. */
  adornment?: ReactNode;
  /** Shown when the row has no action left. Default "-". */
  empty?: ReactNode;
  /** The ⋯ button's accessible name (already translated). Default "Open menu". */
  menuLabel?: string;
  className?: string;
};

export function RowActions({
  actions,
  defaultStyle = "dropdown",
  pinned,
  adornment,
  empty = "-",
  menuLabel,
  className,
}: RowActionsProps) {
  const { t } = useTranslation();
  const tableStyle = useContext(RowActionsStyleContext);
  const { active, openDialog, onOpenChange } = useRowDialog(
    (key) => actions.some((action) => action.key === key && action.keepMounted === true),
  );

  const style: RowActionsStyle = tableStyle ?? defaultStyle;
  const permitted = actions.filter((action) => action.permitted !== false);
  const shown = permitted.filter((action) => action.visible !== false);
  const ordered = [...shown.filter((action) => !action.danger), ...shown.filter((action) => action.danger)];

  const run = (action: RowAction) => {
    if (action.disabled || action.loading) return;
    action.onSelect?.();
    if (action.dialog) openDialog(action.key);
  };

  const activeAction = active ? actions.find((action) => action.key === active.key) : undefined;
  const dialog = activeAction?.dialog ? (
    <Fragment key={active?.seq}>{activeAction.dialog({ open: active?.phase === "open", onOpenChange })}</Fragment>
  ) : null;

  const iconOf = (action: RowAction) => {
    const glyph = action.loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <action.icon className="h-4 w-4" />;
    if (action.showLabel !== true) return glyph;
    return (
      <>
        {glyph}
        <span>{t(action.label)}</span>
      </>
    );
  };

  const iconButton = (action: RowAction, variant: "outline" | "ghost" = "outline") => {
    const label = t(action.label);
    const withText = action.showLabel === true;
    const buttonClass = cn(
      withText ? "h-8 shrink-0 gap-1.5 px-2.5" : "h-8 w-8 shrink-0 p-0",
      action.danger && "text-destructive hover:bg-destructive/10 hover:text-destructive",
    );
    const common = {
      variant,
      size: withText ? ("sm" as const) : ("icon" as const),
      className: buttonClass,
      tooltip: withText ? undefined : action.label,
      tooltipPlacement: "top" as const,
      tooltipDelay: 0,
    };
    if (action.link || action.href) {
      return (
        <MyButton key={action.key} {...common} asChild>
          {action.link
            ? action.link({ "aria-label": label, children: iconOf(action) })
            : (
              <Link href={action.href ?? "#"} target={action.newTab ? "_blank" : undefined} aria-label={label}>
                {iconOf(action)}
              </Link>
            )}
        </MyButton>
      );
    }
    return (
      <MyButton
        key={action.key}
        {...common}
        type="button"
        aria-label={label}
        disabled={action.disabled}
        onClick={(event) => {
          event.stopPropagation();
          run(action);
        }}
      >
        {iconOf(action)}
      </MyButton>
    );
  };

  const menuItem = (action: RowAction) => {
    const glyph = action.loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <action.icon className="mr-2 h-4 w-4" />;
    const content = action.hint ? (
      <>
        {glyph}
        <span className="flex flex-col">
          <span>{t(action.label)}</span>
          <span className="text-xs text-muted-foreground">{action.hint}</span>
        </span>
      </>
    ) : (
      <>
        {glyph}
        {t(action.label)}
      </>
    );
    const itemClass = cn("cursor-pointer", action.danger && "text-destructive focus:text-destructive");
    if (action.link) {
      return (
        <DropdownMenuItem key={action.key} className={itemClass} disabled={action.disabled} asChild>
          {action.link({ children: content })}
        </DropdownMenuItem>
      );
    }
    if (action.href) {
      return (
        <DropdownMenuItem key={action.key} className={itemClass} disabled={action.disabled} asChild>
          <Link href={action.href} target={action.newTab ? "_blank" : undefined}>{content}</Link>
        </DropdownMenuItem>
      );
    }
    return (
      <DropdownMenuItem
        key={action.key}
        className={itemClass}
        disabled={action.disabled}
        onSelect={(event) => {
          if (action.keepMenuOpen) event.preventDefault();
          run(action);
        }}
      >
        {content}
      </DropdownMenuItem>
    );
  };

  const menu = (items: RowAction[]) => {
    if (items.length === 0) return null;
    const safe = items.filter((action) => !action.danger);
    const danger = items.filter((action) => action.danger);
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <MyButton variant="ghost" className="flex h-8 w-8 shrink-0 p-0 data-[state=open]:bg-muted">
            <DotsHorizontalIcon className="h-4 w-4" />
            <span className="sr-only">{menuLabel ?? "Open menu"}</span>
          </MyButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          collisionPadding={8}
          className="max-h-[var(--radix-dropdown-menu-content-available-height)] overflow-y-auto overscroll-contain"
        >
          {safe.map(menuItem)}
          {safe.length > 0 && danger.length > 0 && <DropdownMenuSeparator />}
          {danger.map(menuItem)}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  };

  if (permitted.length === 0) {
    return <div className={cn("text-right text-muted-foreground", className)}>{empty}</div>;
  }

  let body: ReactNode;
  if (style === "icons") {
    const overflow = ordered.length > ROW_ACTION_ICON_LIMIT;
    const visibleIcons = overflow ? ordered.slice(0, ROW_ACTION_ICON_LIMIT) : ordered;
    const rest = overflow ? ordered.slice(ROW_ACTION_ICON_LIMIT) : [];
    // Room for the most buttons any row of this user can show.
    const slots = Math.min(permitted.length, ROW_ACTION_ICON_LIMIT) + (permitted.length > ROW_ACTION_ICON_LIMIT ? 1 : 0);
    // Text buttons differ in width, so no fixed room is kept for them.
    const hasLabels = permitted.some((action) => action.showLabel);
    // Phones get the ⋯ menu; desktop the icons. Chosen by CSS, so the first paint is already right.
    body = (
      <>
        <div className={cn("hidden items-center justify-end gap-1 md:flex", !hasLabels && ICON_SLOT_WIDTH[slots])}>
          {visibleIcons.map((action) => iconButton(action))}
          {menu(rest)}
        </div>
        <div className="flex md:hidden">{menu(ordered)}</div>
      </>
    );
  } else {
    const pinnedActions = pinned ? ordered.filter((action) => pinned.includes(action.key)) : [];
    body = (
      <>
        {menu(ordered)}
        {pinnedActions.map((action) => iconButton(action, "ghost"))}
      </>
    );
  }

  return (
    <div className={cn("flex items-center justify-end gap-1", className)}>
      {ordered.length === 0 ? <span className="text-muted-foreground">{empty}</span> : body}
      {adornment}
      {dialog}
    </div>
  );
}
