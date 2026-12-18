import { useEffect, useRef, useState } from "react";

import "./ClothingTryOn.css";

import {
  MIN_CLOTHES_COVERAGE,
  prepareRecolour,
  renderColour,
  showOriginal
} from "../../utils/clothingRecolor";

const HEX_PATTERN = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

const validColours = (list) =>
  (Array.isArray(list) ? list : []).filter(
    (c) => c && typeof c.hex === "string" && HEX_PATTERN.test(c.hex.trim())
  );

const loadImage = (src) =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not load the photo."));
    img.src = src;
  });


// Try-on: recolours the clothes in the user's own photo, keeping folds and
// texture. Runs in the browser. If no clothes are found (or the model can't
// load), it falls back to a cloth drape under the chin.
//
// Optional controlled selection: pass `selected` ({ hex, name, good }) and
// `onSelect(colour)` so other controls (the Results palette) can drive it.
// Without them it keeps its own selection, as before.
const ClothingTryOn = ({
  imageSrc,
  suitable = [],
  avoid = [],
  selected: selectedProp,
  onSelect
}) => {

  const canvasRef = useRef(null);

  const stateRef = useRef(null);

  const suits = validColours(suitable);

  const avoids = validColours(avoid);

  const first = suits[0] || avoids[0] || null;

  const [status, setStatus] = useState("loading"); // loading | ready | fallback

  const [ownSelected, setOwnSelected] = useState(
    first ? { ...first, good: suits.length > 0 } : null
  );

  const controlled = typeof onSelect === "function" && selectedProp !== undefined;

  const selected = controlled ? selectedProp : ownSelected;

  const selectedKey = selected ? `${selected.hex}|${selected.good}` : "";

  // "Show original" applies to the colour it was pressed on; picking another
  // colour (here or from outside) returns to the try-on.
  const [originalKey, setOriginalKey] = useState(null);

  const original = originalKey !== null && originalKey === selectedKey;

  const selectedHex = selected?.hex || null;


  // Find the clothes once per photo.
  useEffect(() => {

    let cancelled = false;

    stateRef.current = null;

    setStatus("loading");

    (async () => {

      try {

        const img = await loadImage(imageSrc);

        const state = await prepareRecolour(img, canvasRef.current);

        if (cancelled) return;

        if (state.coverage < MIN_CLOTHES_COVERAGE) {
          setStatus("fallback");
          return;
        }

        stateRef.current = state;

        setStatus("ready");

      } catch (err) {

        if (cancelled) return;

        console.warn("Clothing try-on unavailable:", err?.message || err);

        setStatus("fallback");
      }
    })();

    return () => {
      cancelled = true;
    };

  }, [imageSrc]);


  // Repaint when the colour or the original/try-on toggle changes.
  useEffect(() => {

    const state = stateRef.current;

    if (status !== "ready" || !state) return;

    if (original || !selectedHex) showOriginal(state);
    else renderColour(state, selectedHex);

  }, [status, selectedHex, original]);


  if (!imageSrc) return null;

  const pick = (colour, good) => {
    setOriginalKey(null);
    const next = { ...colour, good };
    if (controlled) onSelect(next);
    else setOwnSelected(next);
  };

  const hex = selected?.hex.trim().toUpperCase();

  const statusText =
    status === "loading"
      ? "Finding your clothes…"
      : status === "ready"
        ? original ? "Original photo" : "Your clothes · texture kept"
        : "Cloth preview";

  const renderButtons = (list, good) =>
    list.map((colour, index) => {
      const active = !original && selected?.hex === colour.hex && selected?.good === good;
      return (
        <li key={`${colour.hex}-${index}`}>
          <button
            type="button"
            className={`ag-tryon__dot ${active ? "is-active" : ""}`.trim()}
            style={{ backgroundColor: colour.hex }}
            onClick={() => pick(colour, good)}
            aria-pressed={active}
            aria-label={`Try ${colour.name || colour.hex}${good ? "" : " (colour to avoid)"}`}
            title={colour.name || colour.hex}
          />
        </li>
      );
    });


  return (

    <div className="ag-tryon">

      <div className="ag-tryon__photo">

        {/* The canvas holds the recoloured photo once the clothes are found. */}
        <canvas
          ref={canvasRef}
          className={`ag-tryon__canvas ${status === "ready" ? "" : "is-hidden"}`.trim()}
          role="img"
          aria-label={
            selected && !original
              ? `Your photo with your clothes in ${selected.name || hex}`
              : "Your uploaded photo"
          }
        />

        {status !== "ready" && (
          <img src={imageSrc} alt="Your uploaded photo" className="ag-tryon__img" />
        )}

        {status === "fallback" && selected && (
          <svg key={selectedKey} className="ag-tryon__cloth" viewBox="0 0 400 150" preserveAspectRatio="none" aria-hidden="true">
            <path style={{ fill: selected.hex }} d="M0 52 C60 40 120 22 160 0 L200 74 L240 0 C280 22 340 40 400 52 V150 H0Z" />
            <path d="M160 0 L200 74 L240 0" fill="none" stroke="rgba(0,0,0,.18)" strokeWidth="3" />
            <path d="M70 150 C90 110 110 90 130 70 M330 150 C310 110 290 90 270 70" fill="none" stroke="rgba(0,0,0,.10)" strokeWidth="5" strokeLinecap="round" />
          </svg>
        )}

        {selected && !original && (
          <span className="ag-tryon__tag" title={`${selected.name || "Colour"} · ${hex}`}>
            <i style={{ backgroundColor: selected.hex }} aria-hidden="true" />
            {selected.name || "Colour"} · {hex}
          </span>
        )}

        {selected && !original && (
          <span className={`ag-tryon__verdict ${selected.good ? "is-good" : "is-avoid"}`}>
            {selected.good ? "Suits you" : "Avoid"}
          </span>
        )}

        <span className="ag-tryon__status" role="status">{statusText}</span>

      </div>


      {(suits.length > 0 || avoids.length > 0) && (

        <div className="ag-tryon__controls">

          {suits.length > 0 && (
            <div className="ag-tryon__group">
              <span className="ag-tryon__label">Quick drape · suits you</span>
              <ul>{renderButtons(suits, true)}</ul>
            </div>
          )}

          {avoids.length > 0 && (
            <div className="ag-tryon__group">
              <span className="ag-tryon__label ag-tryon__label--avoid">Avoid</span>
              <ul>{renderButtons(avoids, false)}</ul>
            </div>
          )}

          {status === "ready" && (
            <button
              type="button"
              className={`ag-tryon__toggle ${original ? "is-active" : ""}`.trim()}
              onClick={() => setOriginalKey(original ? null : selectedKey)}
              aria-pressed={original}
            >
              {original ? "Show try-on" : "Show original"}
            </button>
          )}

        </div>
      )}

      <p className="ag-tryon__note">
        {status === "fallback"
          ? "We couldn't find clothes in this photo, so a cloth drape shows the colour under your chin."
          : "Pick a colour and your own clothes change to it, keeping their folds and texture. Your photo stays on this device."}
      </p>

    </div>
  );
};

export default ClothingTryOn;
