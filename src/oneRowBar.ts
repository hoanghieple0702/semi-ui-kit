"use client";

import { createContext } from "react";

/**
 * True inside a StickyContextBar (#429). From lg the bar is one row exactly while the filter row's max-content fits
 * beside the search, so a FilterChipRow there keeps that width the same in every state: fixed-width chips and sort, a
 * held place for "clear filters", and the idle controls and the selection bar stacked in one cell.
 */
export const OneRowBarContext = createContext(false);
