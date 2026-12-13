# Tool apps (extension)

Layout for an editor around a canvas or 3D view. It builds on `DESIGN_SYSTEM.md` (§4b for the header) and never
contradicts it; other apps do not need it.

- Left `SidePanel` (320 px, collapses to a rail with the sidebar
  icon), sections `p-3 sm:p-3.5 border-b border-divider`, labels `text-ui font-medium text-muted`, rarely used
  options under a collapsed "Tuỳ chọn khác". Floating canvas controls come from `@semi/ui/styles` (`VIEWPORT_TOOLBAR`
  top centre, `VIEWPORT_PILL` undo/redo bottom centre, `VIEWPORT_ROUND_BTN` bottom left, `VIEWPORT_BADGE` bottom
  right). Phones: canvas on top, settings in a bottom sheet titled with the app name. No file open: a start screen
  whose heading is the app's name and whose big tile is the app's icon in its tone.
