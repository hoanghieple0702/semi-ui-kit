"use client";

// Internal: a layer (a sheet) that owns one history entry while it is open, so the back swipe / Back button closes it
// instead of leaving the page. Layers stack: Back closes the top one only. Filters written with `replace` go onto the
// entry on top (the layer's); popping it shows the URL of the entry below, without them, so the query string that was
// current just before the pop is written back (and again once Next has settled the URL). A filter written with `push`
// meanwhile adds an entry above the layer's: Back undoes that first and Forward puts it back (the layer stays either
// way), closing by hand pops them all. The work is in
// historyLayerCore.ts (one queue for pushes and pops, so none overtakes a pop still on its way).
import { useEffect, useRef } from "react";
import { createHistoryLayers } from "./historyLayerCore";
import { PUSH_EVENT, URL_EVENT, writeSearch } from "./urlState";

let layers: ReturnType<typeof createHistoryLayers> | undefined;
const get = () =>
  (layers ??= createHistoryLayers({
    win: window,
    write: (s) => writeSearch(new URLSearchParams(s), "replace"),
    urlEvent: URL_EVENT,
    pushEvent: PUSH_EVENT,
  }));

/** While `open`, one history entry for the layer; a Back closes it (`onClose`). Closing by hand pops the entry. */
export function useHistoryLayer(open: boolean, onClose: () => void) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!open) return;
    return get().open(() => closeRef.current());
  }, [open]);
}
