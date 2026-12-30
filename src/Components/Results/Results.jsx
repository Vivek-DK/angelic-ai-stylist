import React, {
  useEffect,
  useState,
  useContext
} from "react";

// Results.css now holds the Atelier Results styles plus the two legacy
// globals (.icon, .spin) that other pages may still use until the cleanup.
import "./Results.css";

import {
  FiCheck,
  FiMessageCircle,
  FiPlus,
  FiSave
} from "react-icons/fi";

import {
  toast
} from "react-toastify";

import {
  Link,
  useNavigate
} from "react-router-dom";

import {
  UserContext
} from "../../context/UserContext";

import {
  generateUploadUrl,
  uploadImage
} from "../../services/uploadService";

import {
  saveHistory
} from "../../services/historyService";

import { isCanceledRequest } from "../../utils/api";

import {
  toColorList
} from "../../utils/reportHelpers";

import ColorPalette from "../ColorPalette/ColorPalette";

import ClothingTryOn from "../ClothingTryOn/ClothingTryOn";

import { FACE_SHAPE_PATHS } from "../Atelier";

import { openChat } from "../Layout/navigation";

import {
  Button,
  Dialog,
  Input
} from "../ui";


// Matches the backend validator: Joi.string().trim().min(2).max(100).
const NAME_MIN = 2;

const NAME_MAX = 100;

const HEX_PATTERN = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

const isNumber = (value) =>
  typeof value === "number" && Number.isFinite(value);

const clampPercent = (value) => Math.min(100, Math.max(0, value));

// The six labels the backend returns (hex_to_skin_tone in main.py), with a
// reference colour for each step of the scale. These are reference swatches,
// not the measured skin colour.
const TONE_SCALE = [
  { label: "Fair", hex: "#F3D9C9" },
  { label: "Light", hex: "#E8C1A0" },
  { label: "Medium", hex: "#C68E6A" },
  { label: "Olive", hex: "#A9764E" },
  { label: "Brown", hex: "#7D5034" },
  { label: "Dark", hex: "#4A2E20" }
];

// Decorative sample dots per season (from the concept).
const SEASONS = [
  { label: "Spring", dots: ["#FF7F50", "#50C878", "#FADADD"] },
  { label: "Summer", dots: ["#B0E0E6", "#D8BFD8", "#4682B4"] },
  { label: "Autumn", dots: ["#E2725B", "#6B8E23", "#654321"] },
  { label: "Winter", dots: ["#0F52BA", "#000000", "#E0115F"] }
];

const SHAPE_NAMES = Object.keys(FACE_SHAPE_PATHS);

// Donut ring: r = 45, circumference ≈ 283.
const RING = 283;

const known = (value) =>
  typeof value === "string" && value.trim() && value !== "Unknown" ? value : null;


const Result = () => {

  const navigate = useNavigate();

  const { user } = useContext(UserContext);

  const [data, setData] = useState(null);

  const [saving, setSaving] = useState(false);

  const [saved, setSaved] = useState(false);

  const [showModal, setShowModal] = useState(false);

  const [analysisName, setAnalysisName] = useState("");

  const [nameError, setNameError] = useState("");

  // Colour shown on the try-on ({ hex, name, good }); null = default.
  const [tryOn, setTryOn] = useState(null);


  // ==========================================
  // LOAD RESULT
  // ==========================================

  useEffect(() => {

    const stored = localStorage.getItem("analysisResult");

    if (!stored) {

      toast.error("No analysis found.");

      navigate("/analysis");

      return;
    }

    try {

      setData(JSON.parse(stored));

    } catch (err) {

      console.error(err);

      toast.error("Invalid analysis data.");

      navigate("/analysis");
    }

  }, []);


  // ==========================================
  // SAVE CLICK
  // ==========================================

  const handleSaveClick = () => {

    if (!user) {

      toast.error("Please login to save.");

      navigate("/login");

      return;
    }

    setNameError("");

    setShowModal(true);
  };


  // ==========================================
  // SAVE ANALYSIS (payload unchanged)
  // ==========================================

  const handleSaveAnalysis = async (e) => {

    e?.preventDefault();

    if (saving) return;

    const trimmedLength = analysisName.trim().length;

    if (trimmedLength < NAME_MIN || trimmedLength > NAME_MAX) {

      setNameError(
        trimmedLength === 0
          ? "Please enter analysis name."
          : `Use ${NAME_MIN}–${NAME_MAX} characters.`
      );

      return;
    }

    setNameError("");

    const suitableColors = data.suitableColors || [];

    const avoidColors = data.avoidColors || [];

    try {

      setSaving(true);

      const token = localStorage.getItem("token");

      // BASE64 → FILE
      const response = await fetch(data.imageSrc);

      const blob = await response.blob();

      const file = new File([blob], "analysis.jpg", { type: blob.type });

      // SIGNED UPLOAD (S3 or Cloudinary, chosen by the server)
      const uploadData = await generateUploadUrl(file.type, token);

      const { imageKey } = uploadData;

      await uploadImage(uploadData, file);

      // SAVE HISTORY
      await saveHistory({
        analysisName,
        imageKey,
        skinTone: data.skinTone,
        faceShape: data.faceShape,
        colors: suitableColors.map((c) => c.hex),
        colorsName: suitableColors.map((c) => c.name),
        avoidColors: avoidColors.map((c) => c.hex),
        avoidColorsName: avoidColors.map((c) => c.name)
      });

      toast.success("Analysis saved successfully!");

      setSaved(true);

      setShowModal(false);

      setAnalysisName("");

    } catch (err) {

      // Cancelled by logout / session change: not an error to show.
      if (isCanceledRequest(err)) return;

      console.error(err);

      toast.error(err.response?.data?.message || "Failed to save analysis.");

      setSaved(false);

    } finally {

      setSaving(false);
    }
  };


  if (!data) return null;

  const suitable = toColorList(data.suitableColors);

  const avoid = toColorList(data.avoidColors);

  const season = known(data.toneSeason);

  const undertone = known(data.toneUndertone);

  const faceShapeConfidence = isNumber(data.faceShapeConfidence)
    ? clampPercent(data.faceShapeConfidence * 100)
    : null;

  const toneMatch = isNumber(data.confidence) ? clampPercent(data.confidence) : null;

  const toneStep = TONE_SCALE.find((t) => t.label === data.skinTone) || null;

  const primaryShape = SHAPE_NAMES.includes(data.primaryFaceShape) ? data.primaryFaceShape : null;

  const secondaryShape =
    primaryShape && SHAPE_NAMES.includes(data.secondaryFaceShape) && data.secondaryFaceShape !== primaryShape
      ? data.secondaryFaceShape
      : null;

  const faceShape = known(data.faceShape) && data.faceShape !== "Undetected" ? data.faceShape : null;

  // Colour on the try-on: the user's pick, otherwise the first valid
  // "suits you" colour (then the first "avoid" colour), as before.
  const firstValid = (list) =>
    list.find((c) => typeof c.hex === "string" && HEX_PATTERN.test(c.hex.trim())) || null;

  const defaultSuit = firstValid(suitable);

  const defaultAvoid = defaultSuit ? null : firstValid(avoid);

  const activeColour =
    tryOn ||
    (defaultSuit
      ? { ...defaultSuit, good: true }
      : defaultAvoid
        ? { ...defaultAvoid, good: false }
        : null);

  const pickFromPalette = (good) => (colour) => setTryOn({ ...colour, good });

  const titleParts = [
    known(data.skinTone),
    season,
    faceShape
  ];


  return (

    <section className="at-res">

      <header className="at-res__head">

        <div>

          <p className="at-label">Your latest analysis</p>

          <h1 className="at-h1 at-res__title">
            {titleParts.some(Boolean) ? (
              <>
                {titleParts[0]}
                {titleParts[0] && (season || faceShape) && ", "}
                {season && <em className="at-accent">{season}</em>}
                {season && faceShape && ", "}
                {faceShape}
              </>
            ) : (
              <>Your colour <em className="at-accent">profile</em></>
            )}
          </h1>

        </div>

        <span className="at-chip at-chip--est">
          AI estimates: lighting and pose can change them
        </span>

      </header>


      <div className="at-res__body">

        <div className="at-res__grid">

          <div className="at-card at-res__drape">

            <ClothingTryOn
              imageSrc={data.imageSrc}
              suitable={suitable}
              avoid={avoid}
              selected={activeColour}
              onSelect={setTryOn}
            />

          </div>


          <div className="at-res__tiles">

            {/* Skin tone */}
            <article className="at-res__tile at-res__tile--skin">

              <div className="at-res__tile-top">

                <div>
                  <h2 className="at-label">Skin tone</h2>
                  <p className="at-res__val">{data.skinTone || "Not determined"}</p>
                  {undertone && (
                    <span className="at-chip at-chip--est">{undertone} undertone · estimate</span>
                  )}
                </div>

                {toneStep && (
                  <span
                    className="at-res__tone-big"
                    style={{ backgroundColor: toneStep.hex }}
                    title={`Reference colour for ${toneStep.label}`}
                    aria-hidden="true"
                  />
                )}

              </div>

              {toneStep && (
                <ol className="at-res__scale" aria-label="Skin tone scale">
                  {TONE_SCALE.map((t) => {
                    const on = t.label === toneStep.label;
                    return (
                      <li key={t.label} className={on ? "is-on" : undefined} aria-current={on ? "true" : undefined}>
                        <i style={{ backgroundColor: t.hex }} aria-hidden="true" />
                        {t.label}
                        {on && <span className="ag-visually-hidden"> (your result)</span>}
                      </li>
                    );
                  })}
                </ol>
              )}

            </article>


            {/* Season */}
            <article className="at-res__tile at-res__tile--season">

              <h2 className="at-label">Season</h2>

              <p className="at-res__val">{season || "Not determined"}</p>

              <span className="at-chip at-chip--est">Estimate · from your skin tone</span>

              <ul className="at-res__seasons" aria-label="Seasons">
                {SEASONS.map((s) => {
                  const on = s.label === season;
                  return (
                    <li key={s.label} className={on ? "is-on" : undefined} aria-current={on ? "true" : undefined}>
                      <span className="at-res__season-dots" aria-hidden="true">
                        {s.dots.map((d) => <i key={d} style={{ backgroundColor: d }} />)}
                      </span>
                      {s.label}
                      {on && <span className="ag-visually-hidden"> (your result)</span>}
                    </li>
                  );
                })}
              </ul>

            </article>


            {/* Face shape */}
            <article className="at-res__tile at-res__tile--shape">

              <h2 className="at-label">Face shape</h2>

              <p className="at-res__val">{data.faceShape || "Not determined"}</p>

              <ul className="at-res__shapes" aria-label="Face shapes">
                {SHAPE_NAMES.map((name) => {
                  const on = name === primaryShape;
                  const sec = name === secondaryShape;
                  return (
                    <li
                      key={name}
                      className={on ? "is-on" : sec ? "is-sec" : undefined}
                      aria-current={on ? "true" : undefined}
                    >
                      <svg viewBox="0 0 54 68" aria-hidden="true">
                        <path d={FACE_SHAPE_PATHS[name]} />
                      </svg>
                      {name}
                      {on && <span className="ag-visually-hidden"> (top match)</span>}
                      {sec && <span className="ag-visually-hidden"> (second match)</span>}
                    </li>
                  );
                })}
              </ul>

              <div
                className="at-res__meter"
                role="meter"
                aria-label="Model confidence"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={faceShapeConfidence !== null ? Math.round(faceShapeConfidence) : undefined}
                aria-valuetext={faceShapeConfidence !== null ? `${Math.round(faceShapeConfidence)}%` : "Not available"}
              >
                <b style={{ width: `${faceShapeConfidence ?? 0}%` }} />
              </div>

              <p className="at-small">
                Model confidence{" "}
                <strong>{faceShapeConfidence !== null ? `${Math.round(faceShapeConfidence)}%` : "not available"}</strong>
                : how strongly the model favours this shape, not accuracy.
                {secondaryShape && ` Second match: ${secondaryShape}.`}
                {" "}Face-shape detection is experimental and can be wrong.
              </p>

            </article>


            {/* Tone match */}
            <article className="at-res__tile at-res__tile--match">

              <h2 className="at-label">Tone match</h2>

              <div className="at-res__donut">

                <div
                  className="at-res__ring"
                  role="meter"
                  aria-label="Tone match"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={toneMatch !== null ? Math.round(toneMatch) : undefined}
                  aria-valuetext={toneMatch !== null ? `${Math.round(toneMatch)}%` : "Not available"}
                >
                  <svg viewBox="0 0 112 112" aria-hidden="true">
                    <circle className="at-res__ring-bg" cx="56" cy="56" r="45" />
                    {toneMatch !== null && (
                      <circle
                        className="at-res__ring-fg"
                        cx="56"
                        cy="56"
                        r="45"
                        style={{ "--off": RING * (1 - toneMatch / 100) }}
                      />
                    )}
                  </svg>
                  <b aria-hidden="true">{toneMatch !== null ? `${Math.round(toneMatch)}%` : "—"}</b>
                </div>

                <p className="at-small">
                  How closely your measured skin colour matches the nearest
                  reference tone (100% = exact match). It is not a measure of
                  accuracy.
                </p>

              </div>

            </article>

          </div>

        </div>


        <div className="at-res__pal">
          <ColorPalette
            variant="atelier"
            title={<>Colours that <em className="at-accent">suit you</em></>}
            meta={suitable.length ? `${suitable.length} shades · based on skin depth` : ""}
            colors={suitable}
            selectedHex={activeColour?.good ? activeColour.hex : null}
            onSelect={pickFromPalette(true)}
          />
        </div>

        <div className="at-res__pal">
          <ColorPalette
            variant="atelier"
            avoid
            title="Colours to avoid"
            meta={avoid.length ? `${avoid.length} shades` : ""}
            colors={avoid}
            selectedHex={activeColour && !activeColour.good ? activeColour.hex : null}
            onSelect={pickFromPalette(false)}
          />
        </div>


        <div className="at-res__actions">

          <button
            type="button"
            className="at-btn at-btn--primary"
            onClick={handleSaveClick}
            disabled={saved || saving}
            aria-busy={saving || undefined}
          >
            {saving ? (
              <span className="at-res__spinner" aria-hidden="true" />
            ) : saved ? (
              <FiCheck aria-hidden="true" />
            ) : (
              <FiSave aria-hidden="true" />
            )}
            {saving ? "Saving…" : saved ? "Saved to lookbook" : "Save to lookbook"}
          </button>

          <Link to="/analysis" className="at-btn at-btn--ghost">
            <FiPlus aria-hidden="true" /> New analysis
          </Link>

          <button type="button" className="at-btn at-btn--ghost" onClick={openChat}>
            <FiMessageCircle aria-hidden="true" /> Ask the stylist about this palette
          </button>

        </div>

      </div>


      <Dialog
        open={showModal}
        onClose={() => !saving && setShowModal(false)}
        title="Save Analysis"
        description="Enter a name for this analysis."
      >

        <form onSubmit={handleSaveAnalysis} noValidate>

          <Input
            label="Analysis name"
            placeholder="e.g. Summer look"
            value={analysisName}
            onChange={(e) => setAnalysisName(e.target.value)}
            helperText={`${NAME_MIN}–${NAME_MAX} characters.`}
            error={nameError}
            autoComplete="off"
          />

          <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">

            <Button
              variant="secondary"
              onClick={() => setShowModal(false)}
              disabled={saving}
            >
              Cancel
            </Button>

            <Button type="submit" loading={saving}>
              {saving ? "Saving…" : "Save"}
            </Button>

          </div>

        </form>

      </Dialog>

    </section>
  );
};

export default Result;
