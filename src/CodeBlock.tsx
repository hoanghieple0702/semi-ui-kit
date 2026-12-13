"use client";

// Code to read or copy: a mono block with a copy button, an optional title (file name, language) and wrapping off, so
// long lines scroll sideways, indentation kept. Syntax colours come from src/highlight.ts (no library; themed tone
// tokens, same spans on the server and the client) when `language` is set or the title's extension names one;
// otherwise plain text. On a touch phone the
// copy button is 44px (BTN_HIT): the title row grows to h-12 around it (44px + its border); without a title the pre
// keeps it clear (pr-14) and is tall enough to hold it (min-h-13 = 4px + 44px + 4px).
import React, { useMemo, useState } from "react";
import { Button } from "./Button";
import { useSemiLocale } from "./locale";
import { cn } from "../styles/utils";
import { highlight, resolveLanguage, TOKEN_CLASS } from "./highlight";

export function CodeBlock({
  code,
  title,
  language,
  className,
}: {
  code: string;
  /** File name or language above the code ("app/layout.tsx"). */
  title?: string;
  /**
   * Syntax highlighting: `ts`, `tsx`, `js`, `jsx`, `json`, `css`, `html`, `bash` or `python` (aliases such as `sh`, `py`, `typescript` work).
   * Left out, it comes from the extension of `title` ("app/globals.css" → css); with neither, or an unknown name, the code stays plain text.
   */
  language?: string;
  className?: string;
}) {
  const lang = resolveLanguage(language, title);
  const tokens = useMemo(() => highlight(code, lang), [code, lang]);
  const t = useSemiLocale();
  const [copied, setCopied] = useState(false);
  const copy = () => {
    void navigator.clipboard?.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  const button = (
    <Button size="sm" variant="ghost" iconOnly icon={copied ? "check" : "copy"} aria-label={copied ? t.copied : t.copy} title={copied ? t.copied : t.copy} onClick={copy} className={title ? "" : "!absolute right-2 top-2 pointer-coarse:max-sm:right-1 pointer-coarse:max-sm:top-1 semi-touch:right-1 semi-touch:top-1"} />
  );
  return (
    <div data-semi="CodeBlock" data-language={lang ?? undefined} className={cn("relative rounded-control border border-line bg-field", className)}>
      {title && (
        <div className="flex items-center justify-between gap-2 border-b border-divider px-3 h-9 pointer-coarse:max-sm:h-12 semi-touch:h-12">
          <span className="text-chrome font-medium text-muted truncate semi-marks">{title}</span>
          {button}
        </div>
      )}
      {!title && button}
      <pre tabIndex={0} className={cn("overflow-x-auto p-3 [tab-size:2] text-ui leading-relaxed text-body outline-none focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-2 focus-visible:outline-solid rounded-control", !title && "pr-12 pointer-coarse:max-sm:pr-14 pointer-coarse:max-sm:min-h-13 semi-touch:pr-14 semi-touch:min-h-13")}>
        <code className="font-mono">
          {tokens.map(([type, text], i) => (type ? <span key={i} className={TOKEN_CLASS[type]}>{text}</span> : text))}
        </code>
      </pre>
    </div>
  );
}
