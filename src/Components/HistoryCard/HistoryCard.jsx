import { useRef } from "react";

import {
  FiShare2,
  FiTrash2
} from "react-icons/fi";

import {
  formatDate,
  toColorList
} from "../../utils/reportHelpers";

import { PaintChip } from "../Atelier";

import "./HistoryCard.css";


// One saved analysis on the Lookbook (Dashboard) page, drawn as a swatch
// book: the record's own suitable colours fanned out, its photo as an
// avatar, then name, tags and date.
// Data shape: history entry from GET /api/history/all.

// Paint chips shown in the fan (the pill still counts every shade).
const MAX_FAN = 7;

// Book backgrounds cycle through soft theme tints.
const BOOK_TINTS = [
  "var(--ag-primary-soft)",
  "var(--ag-peach-soft)",
  "var(--ag-sage-soft)",
  "var(--ag-gold-soft)"
];

// Tilt never exceeds 8° (±0.5 × 16).
const TILT_DEG = 16;

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;


const HistoryCard = ({
  entry,
  index = 0,
  deleting = false,
  onView,
  onShare,
  onDelete
}) => {

  const cardRef = useRef(null);

  const suitable = toColorList(entry.colors, entry.colorsName);

  const fan = suitable.slice(0, MAX_FAN);

  const middle = (fan.length - 1) / 2;

  const name = entry.analysisName || "Untitled analysis";

  const tags = [entry.skinTone, entry.faceShape].filter(Boolean);


  // Gentle 3D tilt: mouse/pen only, off for reduced motion.
  const handlePointerMove = (event) => {

    const card = cardRef.current;

    if (!card || event.pointerType === "touch" || prefersReducedMotion()) return;

    const rect = card.getBoundingClientRect();

    const x = (event.clientX - rect.left) / rect.width - 0.5;

    const y = (event.clientY - rect.top) / rect.height - 0.5;

    card.style.transform =
      `perspective(900px) rotateY(${(x * TILT_DEG).toFixed(2)}deg) ` +
      `rotateX(${(-y * TILT_DEG).toFixed(2)}deg) translateY(-4px)`;

    card.classList.add("at-dash-look--tilted");
  };

  const resetTilt = () => {

    const card = cardRef.current;

    if (!card) return;

    card.style.transform = "";

    card.classList.remove("at-dash-look--tilted");
  };


  return (

    <article
      ref={cardRef}
      className={`at-dash-look${deleting ? " at-dash-look--busy" : ""}`}
      aria-busy={deleting || undefined}
      onPointerMove={handlePointerMove}
      onPointerLeave={resetTilt}
    >

      <div
        className="at-dash-book"
        style={{ background: BOOK_TINTS[index % BOOK_TINTS.length] }}
      >

        <span className="at-dash-book__count">
          {suitable.length} {suitable.length === 1 ? "shade" : "shades"}
        </span>

        <div className="at-dash-book__tools">

          <button
            type="button"
            className="at-dash-icon-btn"
            onClick={() => onShare(entry)}
            aria-label={`Share ${name}`}
            title="Share link"
          >
            <FiShare2 aria-hidden="true" />
          </button>

          <button
            type="button"
            className="at-dash-icon-btn at-dash-icon-btn--danger"
            onClick={() => onDelete(entry)}
            disabled={deleting}
            aria-label={deleting ? `Deleting ${name}` : `Delete ${name}`}
            title={deleting ? "Deleting…" : "Delete"}
          >
            {deleting ? (
              <span className="at-dash-spinner" aria-hidden="true" />
            ) : (
              <FiTrash2 aria-hidden="true" />
            )}
          </button>

        </div>

        {fan.length > 0 && (
          <div className="at-dash-book__fan" aria-hidden="true">
            {fan.map((color, i) => (
              <PaintChip
                key={`${color.hex}-${i}`}
                hex={color.hex}
                showLabel={false}
                className="at-dash-book__chip"
                style={{ "--o": i - middle, zIndex: i }}
              />
            ))}
          </div>
        )}

        {entry.imageUrl ? (
          <img
            src={entry.imageUrl}
            loading="lazy"
            alt={`Photo used for “${name}”`}
            className="at-dash-book__who"
          />
        ) : (
          <span className="at-dash-book__who at-dash-book__who--empty" aria-hidden="true">
            {name.charAt(0).toUpperCase()}
          </span>
        )}

      </div>


      <div className="at-dash-look__bd">

        <h2 className="at-h3 at-dash-look__title">{name}</h2>

        {tags.length > 0 && (
          <ul className="at-dash-look__tags" aria-label="Analysis details">
            {tags.map((tag) => (
              <li key={tag}>{tag}</li>
            ))}
          </ul>
        )}

        <div className="at-dash-look__meta">

          <span>{formatDate(entry.createdAt)}</span>

          <button
            type="button"
            className="at-dash-open"
            onClick={() => onView(entry)}
            aria-label={`Open report: ${name}`}
          >
            Open report <span aria-hidden="true">→</span>
          </button>

        </div>

      </div>

    </article>
  );
};

export default HistoryCard;
