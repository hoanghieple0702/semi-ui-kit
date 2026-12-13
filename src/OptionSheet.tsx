"use client";

// A bottom sheet to choose among options (iOS style): check rows, a search field and "Gợi ý" only above a few options,
// footer [Bỏ chọn] [Xong]. Used by FilterSheet (one sheet per filter group), by CustomSelect on phones and available to
// any form that needs a choice among many. Single choice closes on a pick; multiple stays open.
import React, { useEffect, useState } from "react";
import { Button } from "./Button";
import { CheckRow } from "./CheckRow";
import { Drawer, type DrawerDetent } from "./Drawer";
import { composing, NoResults, SearchField, useOptionSearch } from "./FilterSearch";
import type { FilterOption } from "./filterParams";
import { useSemiLocale } from "./locale";

export interface SheetOption extends FilterOption {
  /** Heading the option is listed under (consecutive options share one); not shown while searching. */
  group?: string;
  disabled?: boolean;
}

/** More options than this get the search field and "Gợi ý". */
export const SHEET_SEARCH_ABOVE = 5;
/** More options than this are a long list: it opens at medium and grows to large when scrolled. */
const LONG = 12;

const HEAD = "px-5 pt-3 pb-1 text-chrome font-medium text-muted truncate";

export function OptionSheet({
  open,
  onClose,
  title,
  options,
  selected,
  onChange,
  single = false,
  clearValue,
  clearable = true,
  searchAbove = SHEET_SEARCH_ABOVE,
  history = true,
}: {
  open: boolean;
  onClose: () => void;
  /** Names the sheet (its heading). */
  title: string;
  options: SheetOption[];
  /** The chosen values (none while `clearValue` is in effect). */
  selected: string[];
  onChange: (selected: string[]) => void;
  /** One choice: a pick replaces the selection and closes the sheet. */
  single?: boolean;
  /** `single`: the option shown while nothing is chosen ("All"); picking it gives `[]`. */
  clearValue?: string;
  /** Show "Bỏ chọn" in the footer. @default true */
  clearable?: boolean;
  /** Options above which the search field and suggestions show. @default 5 */
  searchAbove?: number;
  /** The back swipe closes the sheet (Drawer `history`). @default true */
  history?: boolean;
}) {
  const t = useSemiLocale();
  const searching = options.length > searchAbove;
  const long = options.length > LONG;
  const { query, setQuery, shown } = useOptionSearch(options);
  // a sheet with a search opens at large, a long list at medium (it grows to large when scrolled), a short one stays at medium
  const first: DrawerDetent = searching && !long ? "large" : "medium";
  const [detent, setDetent] = useState<DrawerDetent>(first);
  useEffect(() => {
    if (!open) return;
    setQuery("");
    setDetent(searching ? "large" : "medium");
  }, [open, searching, setQuery]);
  const current = single ? [selected[0] ?? clearValue].filter((v): v is string => v !== undefined) : selected;
  const mode = single ? "single" : "multi";

  const pick = (v: string) => {
    if (single) {
      onChange(v === clearValue ? [] : [v]);
      onClose();
    } else onChange(selected.includes(v) ? selected.filter((x) => x !== v) : [...selected, v]);
  };
  const row = (o: SheetOption, key = o.value) => <CheckRow key={key} label={o.label} checked={current.includes(o.value)} onChange={() => pick(o.value)} mode={mode} count={o.count} query={query} disabled={o.disabled} />;
  const suggestions = searching && !query.trim() ? options.filter((o) => o.suggested) : [];

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={title}
      side="bottom"
      detents={searching || long ? ["medium", "large"] : ["medium"]}
      detent={searching || long ? detent : "medium"}
      onDetentChange={setDetent}
      closeButton={false}
      history={history}
      footer={
        <div className="flex gap-3 w-full">
          {clearable && (
            <Button variant="subtle" size="modal" fullWidth onClick={() => onChange([])} disabled={selected.length === 0}>
              {t.clearSelection}
            </Button>
          )}
          <Button variant="primary" size="modal" fullWidth onClick={onClose}>
            {t.selectDone}
          </Button>
        </div>
      }
    >
      <div
        data-semi="OptionSheet"
        className="-mx-5 -my-5"
        onScrollCapture={(e) => {
          if (long && detent === "medium" && (e.target as HTMLElement).scrollTop > 8) setDetent("large");
        }}
      >
        {searching && (
          <div className="sticky top-0 z-10 bg-panel px-5 pt-4 pb-2">
            <SearchField
              label={title}
              value={query}
              onChange={setQuery}
              onKeyDown={(e) => {
                if (e.key !== "Escape" || !query || composing(e)) return;
                e.preventDefault(); // clears the search, the sheet stays
                setQuery("");
              }}
            />
          </div>
        )}
        <div role={single ? "radiogroup" : "group"} aria-label={title} className={searching ? "" : "pt-2"}>
          {suggestions.length > 0 && (
            <>
              <div className={HEAD}>{t.suggested}</div>
              {suggestions.map((o) => row(o, `s:${o.value}`))}
              <div className={HEAD}>{t.allValues}</div>
            </>
          )}
          {shown.map((o, i) => {
            const g = (o as SheetOption).group;
            const head = !query.trim() && g && g !== (shown[i - 1] as SheetOption | undefined)?.group;
            return (
              <React.Fragment key={o.value}>
                {head && <div className={HEAD}>{g}</div>}
                {row(o)}
              </React.Fragment>
            );
          })}
        </div>
        {shown.length === 0 && (
          <div className="px-5 pb-3">
            <NoResults />
          </div>
        )}
      </div>
    </Drawer>
  );
}
