import React, {
  useEffect,
  useState,
  useContext
} from "react";

// Legacy stylesheet stays imported: its global classes (.icon, .save-btn,
// .spin) still style Contact, UserProfile and Dashboard until their phase.
import "./Results.css";

import {
  FiCheck,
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
  uploadToS3
} from "../../services/uploadService";

import {
  saveHistory
} from "../../services/historyService";

import { isCanceledRequest } from "../../utils/api";

import {
  toColorList
} from "../../utils/reportHelpers";

import ColorPalette from "../ColorPalette/ColorPalette";

import {
  Button,
  Card,
  Chip,
  Dialog,
  Input
} from "../ui";


// Matches the backend validator: Joi.string().trim().min(2).max(100).
const NAME_MIN = 2;

const NAME_MAX = 100;

const isNumber = (value) =>
  typeof value === "number" && Number.isFinite(value);


// Labelled score meter. Shown for any numeric value, including 0.
const ScoreMeter = ({ label, value, explanation }) => {

  const available = isNumber(value);

  const percent = available ? Math.min(100, Math.max(0, value)) : 0;

  return (
    <Card padding="md">

      <div className="flex items-baseline justify-between gap-3">

        <h3 className="m-0 text-sm font-semibold">{label}</h3>

        <span className="text-sm font-semibold tabular-nums">
          {available ? `${Math.round(percent)}%` : "Not available"}
        </span>

      </div>

      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={available ? Math.round(percent) : undefined}
        aria-valuetext={available ? `${Math.round(percent)}%` : "Not available"}
        className="mt-3 h-2 overflow-hidden rounded-pill bg-surface-muted"
      >
        <div className="h-full rounded-pill bg-accent" style={{ width: `${percent}%` }} />
      </div>

      <p className="mt-3 mb-0 text-xs leading-relaxed text-secondary">{explanation}</p>

    </Card>
  );
};


const DetailCard = ({ label, value, children }) => (

  <Card padding="md">

    <h3 className="m-0 text-xs font-semibold tracking-[0.12em] text-secondary uppercase">
      {label}
    </h3>

    <p className="mt-2 mb-0 font-editorial text-3xl leading-tight font-medium">
      {value || "Not determined"}
    </p>

    {children}

  </Card>
);


const Result = () => {

  const navigate = useNavigate();

  const { user } = useContext(UserContext);

  const [data, setData] = useState(null);

  const [saving, setSaving] = useState(false);

  const [saved, setSaved] = useState(false);

  const [showModal, setShowModal] = useState(false);

  const [analysisName, setAnalysisName] = useState("");

  const [nameError, setNameError] = useState("");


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

      // GENERATE S3 URL
      const uploadData = await generateUploadUrl(file.type, token);

      const { uploadUrl, imageKey } = uploadData;

      // UPLOAD TO S3
      await uploadToS3(uploadUrl, file);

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

  const season = data.toneSeason && data.toneSeason !== "Unknown" ? data.toneSeason : null;

  const undertone = data.toneUndertone && data.toneUndertone !== "Unknown" ? data.toneUndertone : null;

  const faceShapeConfidence = isNumber(data.faceShapeConfidence)
    ? data.faceShapeConfidence * 100
    : null;


  return (

    <section className="bg-background px-4 pt-10 pb-16 font-body text-primary md:px-8">

      <div className="mx-auto max-w-[1100px]">

        <header>

          <p className="m-0 text-xs font-semibold tracking-[0.2em] text-secondary uppercase">
            Your analysis
          </p>

          <h1 className="mt-3 mb-0 font-editorial text-4xl leading-tight font-medium md:text-5xl">
            Your colour and face-shape profile
          </h1>

          <p className="mt-3 mb-0 max-w-[60ch] text-base text-secondary">
            AI estimates from your photo. Lighting, pose and camera can change
            the result, so treat them as a starting point.
          </p>

        </header>


        <div className="mt-8 grid gap-6 lg:grid-cols-[320px_1fr] lg:items-start">

          <Card padding="sm" className="overflow-hidden">

            <img
              src={data.imageSrc}
              alt="Your uploaded photo"
              className="block h-auto w-full rounded-sm object-cover"
            />

          </Card>


          <div className="grid gap-4 sm:grid-cols-2">

            <DetailCard label="Skin tone" value={data.skinTone}>

              {undertone && (
                <div className="mt-3">
                  <Chip>{undertone} undertone</Chip>
                </div>
              )}

            </DetailCard>

            <DetailCard label="Season" value={season}>

              <p className="mt-2 mb-0 text-xs text-secondary">
                Estimated from your skin tone.
              </p>

            </DetailCard>

            <DetailCard label="Face shape" value={data.faceShape}>

              <div className="mt-3">
                <Chip>AI estimate</Chip>
              </div>

              {data.primaryFaceShape && (
                <p className="mt-3 mb-0 text-sm">Primary match: {data.primaryFaceShape}</p>
              )}

              <p className="mt-3 mb-0 text-xs leading-relaxed text-secondary">
                Face-shape detection is experimental and can be wrong. Use it
                as a starting point, not a verdict.
              </p>

            </DetailCard>

            <div className="grid gap-4">

              <ScoreMeter
                label="Tone Match"
                value={isNumber(data.confidence) ? data.confidence : null}
                explanation="How closely your measured skin colour matches the nearest reference tone (100% = exact match). It is not a measure of accuracy."
              />

              <ScoreMeter
                label="Model Confidence"
                value={faceShapeConfidence}
                explanation="How strongly the face-shape model favours its top shape. It is not a measure of accuracy."
              />

            </div>

          </div>

        </div>


        <Card padding="lg" className="mt-8">

          <ColorPalette
            title="Colours that suit you"
            description="Suggestions are based on the depth of your skin tone."
            colors={suitable}
          />

          <div className="mt-8 border-t border-subtle pt-8">

            <ColorPalette
              title="Colours to avoid"
              colors={avoid}
            />

          </div>

        </Card>


        <div className="mt-8 flex flex-col gap-3 sm:flex-row">

          <Button
            size="lg"
            onClick={handleSaveClick}
            disabled={saved}
            loading={saving}
            leadingIcon={saved ? <FiCheck /> : <FiSave />}
          >
            {saving ? "Saving…" : saved ? "Saved" : "Save Analysis"}
          </Button>

          <Link
            to="/analysis"
            className="ag-focusable inline-flex min-h-[52px] items-center justify-center gap-2 rounded-pill border border-strong px-8 text-base font-medium text-primary no-underline transition-colors duration-150 hover:bg-hover motion-reduce:transition-none"
          >
            <FiPlus aria-hidden="true" /> New analysis
          </Link>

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
