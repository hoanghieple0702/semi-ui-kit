// Dense data table (transactions, logs, admin lists). Entity overviews stay Bento cards (docs/DESIGN_SYSTEM.md §5);
// use a table when rows are compared column by column. Wrap in a CARD. Cells stay on one line, so on a phone the table
// scrolls sideways instead of squeezing columns; `wrap` on a TD lets a long-text column (notes, descriptions) wrap.
//   <Table>
//     <THead><TR><TH>Mã đơn</TH><TH align="right">Tổng</TH></TR></THead>
//     <TBody>{rows.map((r) => <TR key={r.id} onClick={…}><TD>{r.code}</TD><TD align="right" numeric>{r.total}</TD></TR>)}</TBody>
//   </Table>
import React from "react";
import { cn } from "../styles/utils";

export const TABLE = "w-full text-ui border-collapse";
export const TABLE_HEAD_CELL = "h-[36px] px-3 text-left text-chrome font-medium text-muted whitespace-nowrap";
/** A body cell: the row height of the region's control size tier (36 small, 44 regular, 52 large; #383), never under the touch target on touch inside a text size. A small region pads it 4px, so a small row action keeps the row at 36. */
export const TABLE_CELL = "h-11-row px-3 py-2-row text-body whitespace-nowrap";
/** A clickable row: the hover fill, also while pressed (touch screens have no hover); a row never shrinks (#218). */
export const TABLE_ROW_HOVER = "hover:bg-item-hover active:bg-item-hover transition-hover";

type Align = "left" | "right" | "center";
const ALIGN: Record<Align, string> = { left: "text-left", right: "text-right", center: "text-center" };

/** A dense data table (transactions, logs, admin lists) in its own horizontal scroller; compose it with THead, TBody, TR, TH, TD. */
export function Table({ className, children, ...rest }: React.TableHTMLAttributes<HTMLTableElement>) {
  return (
    <div data-semi="Table" className="w-full rounded-b-card overflow-x-auto overflow-y-hidden overscroll-x-contain">
      <table className={cn(TABLE, className)} {...rest}>
        {children}
      </table>
    </div>
  );
}

/** The header row group of a Table. */
export const THead = (p: React.HTMLAttributes<HTMLTableSectionElement>) => <thead data-semi="THead" {...p} />;

/** The body of a Table (no line under its last row). */
export function TBody({ className, ...rest }: React.HTMLAttributes<HTMLTableSectionElement>) {
  return <tbody data-semi="TBody" data-tbody="" className={cn("[&>tr:last-child>td]:border-b-0", className)} {...rest} />;
}

/** A clickable row (onClick) gets the hover fill and a pointer; give it a link or button inside for keyboard users. */
export function TR({ className, onClick, ...rest }: React.HTMLAttributes<HTMLTableRowElement>) {
  return <tr data-semi="TR" data-tr="" onClick={onClick} data-clickable={onClick ? "" : undefined} className={cn(onClick && "transition-hover cursor-pointer", className)} {...rest} />;
}

/** A column header cell (`scope="col"`); `align` for numeric columns. */
export function TH({ align = "left", className, ...rest }: React.ThHTMLAttributes<HTMLTableCellElement> & { align?: Align }) {
  return <th data-semi="TH" data-th="" scope="col" className={cn(TABLE_HEAD_CELL, ALIGN[align], className)} {...rest} />;
}

/** `numeric` right-aligns and sets tabular-nums (money, counts, dates); `wrap` lets long text wrap (min 12rem wide). */
export function TD({
  align,
  numeric = false,
  wrap = false,
  className,
  ...rest
}: React.TdHTMLAttributes<HTMLTableCellElement> & { align?: Align; numeric?: boolean; wrap?: boolean }) {
  return (
    <td data-semi="TD" data-td=""
      className={cn(TABLE_CELL, ALIGN[align ?? (numeric ? "right" : "left")], numeric && "tabular-nums", wrap && "!whitespace-normal min-w-48", className)}
      {...rest}
    />
  );
}

/** A two-line cell: a title and one secondary line (12px, muted). */
export function CellStack({ title, secondary }: { title: React.ReactNode; secondary?: React.ReactNode }) {
  return (
    <div data-semi="CellStack" data-cell-stack="" className="min-w-0">
      <div className="font-medium text-strong">{title}</div>
      {secondary != null && secondary !== "" && <div className="mt-1 text-chrome text-muted">{secondary}</div>}
    </div>
  );
}
