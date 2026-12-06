import katex from "katex";
import { Fragment } from "react";

const renderedCache = new Map<string, string>();

function renderTexHtml(tex: string, display: boolean): string {
  const key = `${display ? "D" : "I"}${tex}`;
  let html = renderedCache.get(key);
  if (html === undefined) {
    html = katex.renderToString(tex, {
      displayMode: display,
      throwOnError: false,
      strict: "ignore",
    });
    renderedCache.set(key, html);
  }
  return html;
}

export function Tex({
  tex,
  display = false,
  className,
}: {
  tex: string;
  display?: boolean;
  className?: string;
}) {
  return (
    <span
      className={className ? `math ${className}` : "math"}
      dir="ltr"
      dangerouslySetInnerHTML={{ __html: renderTexHtml(tex, display) }}
    />
  );
}

/** Splits Hebrew text with inline `$...$` KaTeX math into isolated LTR math spans. */
export function Rich({ text }: { text: string }) {
  const parts = text.split("$");
  return (
    <>
      {parts.map((part, index) =>
        index % 2 === 1 ? (
          <Tex key={index} tex={part} />
        ) : (
          <Fragment key={index}>{part}</Fragment>
        ),
      )}
    </>
  );
}

/** Renders a monochrome NITE diagram or chart cleanly in dark obsidian mode. */
export function NiteDiagram({
  src,
  alt,
  className,
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  return (
    <div
      className={className}
      style={{
        background: "var(--paper)",
        borderRadius: "0.875rem",
        padding: "0.75rem",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        border: "1px solid var(--line)",
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        style={{
          maxWidth: "100%",
          height: "auto",
          display: "block",
          borderRadius: "0.375rem",
        }}
      />
    </div>
  );
}
