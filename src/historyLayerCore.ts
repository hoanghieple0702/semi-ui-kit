// Internal: the logic of historyLayer.ts with no imports, so a test can run it against a fake history. See there for what
// a layer is. Every change of the history goes through one queue, so nothing is pushed while a pop we caused is still
// on its way (StrictMode, a close followed at once by an open, two layers closing in one tick).
export interface LayerEnv {
  win: {
    history: { state: unknown; pushState(state: unknown, title: string): void; go(delta: number): void; back(): void };
    location: { pathname: string; search: string };
    addEventListener(type: string, listener: () => void): void;
  };
  /** Replace the search of the current URL (and tell the readers). */
  write: (search: string) => void;
  /** Fired after a write to the URL: the layers note the search that is current. */
  urlEvent: string;
  /** Fired after a `pushState` to the URL by the kit (a filter written in `push` mode while a layer is open). */
  pushEvent: string;
}

const MARK = "__semiLayer";

type Layer = { id: number; close: () => void; search: string; path: string; extra: number; pushed: boolean };
type Op = { kind: "push"; layer: Layer } | { kind: "pop"; n: number; search: string };

export function createHistoryLayers({ win, write, urlEvent, pushEvent }: LayerEnv) {
  const stack: Layer[] = [];
  const queue: Op[] = [];
  let busy = false; // a `history.go` we caused is on its way: nothing is pushed or popped until its popstate
  let restoreTo = "";
  let timer: ReturnType<typeof setTimeout> | undefined;
  let scheduled = false;
  let bound = false;
  let ids = 0;

  const search = () => win.location.search;

  function restore(s: string) {
    const again = () => {
      if (search() !== s) write(s);
    };
    again();
    setTimeout(again, 150); // once Next has settled the URL
  }

  function doPush(layer: Layer) {
    const st = win.history.state;
    win.history.pushState({ ...(st && typeof st === "object" ? st : {}), [MARK]: layer.id }, "");
    layer.pushed = true;
    layer.search = search();
    stack.push(layer);
  }

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    queueMicrotask(() => {
      scheduled = false;
      drain();
    });
  }

  function drain() {
    while (!busy && queue.length) {
      const op = queue.shift()!;
      if (op.kind === "push") {
        doPush(op.layer);
        continue;
      }
      let n = op.n;
      while (queue[0]?.kind === "pop") n += (queue.shift() as Extract<Op, { kind: "pop" }>).n; // layers closing together: one step
      busy = true;
      restoreTo = op.search;
      timer = setTimeout(settle, 1000); // no popstate came (nothing to pop): go on
      win.history.go(-n);
    }
  }

  function settle() {
    if (!busy) return;
    clearTimeout(timer);
    busy = false;
    restore(restoreTo);
    drain();
  }

  function onPop() {
    if (busy) return settle(); // ours
    const top = stack[stack.length - 1];
    if (top) {
      if (top.extra > 0) {
        top.extra -= 1; // Back undid an entry the app pushed while the layer was open (a filter): the layer stays
        top.search = search();
        return;
      }
      stack.pop();
      restore(top.search);
      top.close();
      return;
    }
    // an entry of a layer that is gone (the page was left, or Forward after a Back): not a stop, step over it
    const id = (win.history.state as Record<string, unknown> | null)?.[MARK];
    if (id !== undefined) win.history.back();
  }

  function bind() {
    if (bound) return;
    bound = true;
    win.addEventListener("popstate", onPop);
    win.addEventListener(urlEvent, () => {
      for (const l of stack) l.search = search();
    });
    win.addEventListener(pushEvent, () => {
      const top = stack[stack.length - 1];
      if (top) top.extra += 1;
    });
  }

  /** Give a layer its history entry; the returned function releases it (pops the entry unless Back already did). */
  function open(close: () => void) {
    bind();
    const layer: Layer = { id: ++ids, close, search: search(), path: win.location.pathname, extra: 0, pushed: false };
    if (!busy && !queue.length) doPush(layer);
    else {
      queue.push({ kind: "push", layer });
      schedule();
    }
    return () => {
      if (!layer.pushed) {
        const i = queue.findIndex((o) => o.kind === "push" && o.layer === layer);
        if (i >= 0) queue.splice(i, 1); // closed before it got its entry: nothing to pop
        return;
      }
      const at = stack.indexOf(layer);
      if (at < 0) return; // popped by Back
      stack.splice(at, 1);
      if (win.location.pathname !== layer.path) return; // the page was left: its entry stays, onPop steps over it
      queue.push({ kind: "pop", n: 1 + layer.extra, search: search() });
      schedule();
    };
  }

  return { open };
}
