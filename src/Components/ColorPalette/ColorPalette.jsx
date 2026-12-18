import { useEffect, useRef, useState } from "react";

import { ColorSwatch } from "../ui";

import "./ColorPalette.css";

const HEX_PATTERN = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

// Palette grid. `colors` must be [{ hex, name }] — use toColorList() from
// reportHelpers to normalise saved-history data.
//
// variant="default": the P0 ColorSwatch grid (name + HEX always shown as
// text), used by the report.
// variant="atelier": Results swatches that flip in when scrolled into view.
// With `onSelect(colour)` each swatch is a button (it drives the try-on);
// `selectedHex` marks the active one; `avoid` adds the ✕ badge.
const ColorPalette = ({
  title,
  description = "",
  colors = [],
  emptyText = "No colours available.",
  headingLevel = "h2",
  variant = "default",
  meta = "",
  avoid = false,
  selectedHex = null,
  onSelect
}) => {
  const Heading = headingLevel;
  const list = Array.isArray(colors) ? colors : [];
  const atelier = variant === "atelier";

  const listRef = useRef(null);
  const [inView, setInView] = useState(false);

  // Flip the swatches in once the grid scrolls into view.
  useEffect(() => {
    if (!atelier || inView) return undefined;
    const el = listRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setInView(true);
      return undefined;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true);
          io.disconnect();
        }
      },
      { threshold: 0.2 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [atelier, inView, list.length]);

  if (atelier) {
    return (
      <section className={`at-pal ${avoid ? "at-pal--avoid" : ""}`.trim()}>
        <div className="at-pal__head">
          <Heading className={`at-h2 at-pal__title ${avoid ? "at-pal__title--sm" : ""}`.trim()}>
            {title}
          </Heading>
          {meta && <span className="at-small">{meta}</span>}
        </div>

        {description && <p className="at-small at-pal__desc">{description}</p>}

        {list.length > 0 ? (
          <ul ref={listRef} className={`at-pal__list ${inView ? "is-in" : ""}`.trim()}>
            {list.map((color, index) => {
              const valid = typeof color.hex === "string" && HEX_PATTERN.test(color.hex.trim());
              const value = valid ? color.hex.trim().toUpperCase() : null;
              const name = color.name || (value ? "Colour" : "Unknown colour");
              const selected = Boolean(value) && selectedHex === color.hex;
              const clickable = Boolean(value) && typeof onSelect === "function";

              const body = (
                <>
                  <span
                    className="at-pal__c"
                    style={value ? { backgroundColor: value } : undefined}
                    aria-hidden="true"
                  >
                    {avoid && <span className="at-pal__x">✕</span>}
                  </span>
                  <span className="at-pal__t">
                    {name}
                    <span>{value || "—"}</span>
                  </span>
                </>
              );

              return (
                <li
                  key={`${color.hex}-${index}`}
                  className="at-pal__item"
                  style={{ "--i": index }}
                >
                  {clickable ? (
                    <button
                      type="button"
                      className={`at-pal__swatch ${selected ? "is-selected" : ""}`.trim()}
                      onClick={() => onSelect({ hex: color.hex, name: color.name })}
                      aria-pressed={selected}
                      aria-label={`Try ${name} ${value}${avoid ? " (colour to avoid)" : ""} on your photo`}
                    >
                      {body}
                    </button>
                  ) : (
                    <div className="at-pal__swatch">{body}</div>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="at-small at-pal__desc">{emptyText}</p>
        )}
      </section>
    );
  }

  return (
    <section className="font-body text-primary">
      <Heading className="m-0 font-editorial text-2xl leading-tight font-medium">
        {title}
      </Heading>

      {description && (
        <p className="mt-1 mb-0 text-sm text-secondary">{description}</p>
      )}

      {list.length > 0 ? (
        <ul className="m-0 mt-4 grid list-none grid-cols-[repeat(auto-fill,minmax(88px,1fr))] gap-4 p-0">
          {list.map((color, index) => (
            <li key={`${color.hex}-${index}`} className="min-w-0">
              <ColorSwatch hex={color.hex} name={color.name} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 mb-0 text-sm text-secondary">{emptyText}</p>
      )}
    </section>
  );
};

export default ColorPalette;
