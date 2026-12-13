"use client";

import React from "react";
import { Icon } from "./Icon";
import { MatchText } from "./matchText";
import { cn } from "../styles/utils";

/**
 * One choice of a list in a sheet (iOS style): the label, its count and a check mark at the end while chosen. A radio
 * (`mode="single"`, put in a `role="radiogroup"`) or a checkbox (`"multi"`, in a `role="group"`). `query` bolds the
 * matching part of the label. At least 44px high.
 */
export function CheckRow({
  label,
  checked,
  onChange,
  mode = "multi",
  count,
  query,
  disabled,
}: {
  label: string;
  checked: boolean;
  onChange: () => void;
  mode?: "single" | "multi";
  /** Rows with this choice. */
  count?: number;
  /** The search text: its match in the label is bold. */
  query?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role={mode === "single" ? "radio" : "checkbox"}
      aria-checked={checked}
      disabled={disabled}
      onClick={onChange}
      data-semi="CheckRow"
      className={cn(
        "w-full min-h-11 semi-touch:min-h-(--semi-touch-target) px-5 py-2 flex items-center gap-3 text-left text-ui cursor-pointer outline-none transition-hover",
        "hover:bg-item-hover active:bg-item-hover focus-visible:outline-2 focus-visible:outline-focus focus-visible:-outline-offset-2 focus-visible:outline-solid disabled:opacity-40 disabled:cursor-not-allowed",
        checked ? "text-strong font-medium" : "text-body",
      )}
    >
      <span className="flex-1 min-w-0 break-words semi-marks">
        <MatchText text={label} query={query} />
      </span>
      {count !== undefined && <span className="text-muted tabular-nums shrink-0">{count.toLocaleString("vi-VN")}</span>}
      <span className="w-5 shrink-0 flex justify-center" aria-hidden>
        {checked && <Icon name="check" size="sm" className="icon-unset-4 text-strong" />}
      </span>
    </button>
  );
}
