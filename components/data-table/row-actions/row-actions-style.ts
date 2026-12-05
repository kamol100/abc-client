/**
 * How a table shows the actions of each row.
 *
 *   - "dropdown": one ⋯ button; every action is in its menu.
 *   - "icons": the first ROW_ACTION_ICON_LIMIT actions as icon buttons, the rest under ⋯.
 *
 * Each list page stores its choice as the company setting `row_actions_<page>`
 * (see list-pages.ts). A page that has not been set keeps the look it had before
 * the setting existed (its default in ROW_ACTION_PAGES).
 */
export type RowActionsStyle = "dropdown" | "icons";

export const ROW_ACTIONS_STYLES: readonly RowActionsStyle[] = ["dropdown", "icons"];

/** Icons style: this many actions show as buttons; any more go under ⋯. */
export const ROW_ACTION_ICON_LIMIT = 5;

/** A stored value → a style. Anything unknown is the page's default. */
export function toRowActionsStyle(raw: unknown, fallback: RowActionsStyle): RowActionsStyle {
  return raw === "dropdown" || raw === "icons" ? raw : fallback;
}
