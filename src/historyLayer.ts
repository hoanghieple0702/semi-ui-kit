"use client";

// Internal: a layer (a sheet) that owns one history entry while it is open, so the back swipe / Back button closes it
// instead of leaving the page. Layers stack: Back closes the top one only. Filters are written with `replaceState`
// onto the entry on top (the layer's); popping it shows the URL of the entry below, without them, so the query string
// that was current just before the pop is written back (and again once Next has settled the URL).
import { useEffect, useRef } from "react";
import { URL_EVENT, writeSearch } from "./urlState";

type Layer = { close: () => void; search: string };
const stack: Layer[] = [];
let skip = 0; // pops we caused ourselves (a layer closed by hand)
let restoreTo: string | null = null;
let bound = false;

function restore(search: string) {
  const write = () => {
    if (window.location.search !== search) writeSearch(new URLSearchParams(search), "replace");
  };
  write();
  setTimeout(write, 150);
}

function onPop() {
  if (skip > 0) {
    skip -= 1;
    if (restoreTo !== null) restore(restoreTo);
    return;
  }
  const top = stack.pop();
  if (!top) return;
  restore(top.search);
  top.close();
}

function onUrl() {
  for (const l of stack) l.search = window.location.search;
}

/** While `open`, one history entry for the layer; a Back closes it (`onClose`). Closing by hand pops the entry. */
export function useHistoryLayer(open: boolean, onClose: () => void) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!open) return;
    const path = window.location.pathname;
    const layer: Layer = { close: () => closeRef.current(), search: window.location.search };
    window.history.pushState(window.history.state, "");
    stack.push(layer);
    if (!bound) {
      bound = true;
      window.addEventListener("popstate", onPop);
      window.addEventListener(URL_EVENT, onUrl);
    }
    return () => {
      const at = stack.indexOf(layer);
      if (at < 0) return; // popped by Back
      stack.splice(at, 1);
      if (window.location.pathname !== path) return; // the page was left: nothing of ours to pop
      skip += 1;
      restoreTo = layer.search;
      window.history.back();
    };
  }, [open]);
}
