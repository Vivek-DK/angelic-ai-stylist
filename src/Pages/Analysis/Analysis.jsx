import React, {
  useCallback,
  useEffect,
  useRef,
  useState
} from "react";

// Legacy stylesheet stays imported: its global classes (e.g. .spin) are still
// used by other pages until their own migration phase.
import "./Analysis.css";

import {
  FaMagic,
  FaPalette,
  FaSmile,
  FaCameraRetro,
  FaTshirt,
  FaGem,
  FaStar,
  FaFeather,
  FaSun,
  FaCrown,
  FaLeaf,
  FaHeart
} from "react-icons/fa";

import {
  FiCheck,
  FiImage,
  FiUploadCloud
} from "react-icons/fi";

import {
  toast
} from "react-toastify";

import {
  useNavigate
} from "react-router-dom";

import fileToBase64 from "../../utils/fileToBase64";

import optimizeImage from "../../utils/optimizeImage";

import {
  analyzeImage
} from "../../services/analysisService";

import {
  Button,
  Card,
  ErrorState
} from "../../Components/ui";


const quotes = [
  { icon: <FaMagic />, text: "Style is a way to say who you are without speaking." },
  { icon: <FaPalette />, text: "Fashion is art and you are the canvas." },
  { icon: <FaSmile />, text: "Beauty begins the moment you decide to be yourself." },
  { icon: <FaCameraRetro />, text: "One photo, endless styling possibilities." },
  { icon: <FaTshirt />, text: "Let's find your perfect shades!" },
  { icon: <FaGem />, text: "Elegance is not about being noticed, it's about being remembered." },
  { icon: <FaStar />, text: "Your vibe attracts your style." },
  { icon: <FaFeather />, text: "Wear confidence like it's your favorite outfit." },
  { icon: <FaSun />, text: "Colors are the smiles of nature." },
  { icon: <FaCrown />, text: "Own your look, rule your world." },
  { icon: <FaLeaf />, text: "Simplicity is the keynote of true elegance." },
  { icon: <FaHeart />, text: "Love the skin you're in and the style you wear." }
];

const PHOTO_TIPS = [
  "Face the camera straight on.",
  "Keep your forehead and jawline visible.",
  "Use even, natural light without strong shadows.",
  "One person in the photo, no filters."
];

// Stages follow the real processing steps; nothing advances on a timer.
const STAGES = [
  { id: "optimizing", label: "Optimising image" },
  { id: "analyzing", label: "Analysing image" },
  { id: "preparing", label: "Preparing results" }
];


const Analysis = () => {

  const navigate = useNavigate();

  const fileInputRef = useRef(null);

  // Guards against duplicate submissions (button, Enter key, retry).
  const inFlightRef = useRef(false);

  const [quote] = useState(
    quotes[Math.floor(Math.random() * quotes.length)]
  );

  const [imageFile, setImageFile] = useState(null);

  const [previewURL, setPreviewURL] = useState(null);

  const [loading, setLoading] = useState(false);

  // { current: stage id, failed: stage id | null }
  const [stage, setStage] = useState({ current: null, failed: null });

  const [error, setError] = useState(null);

  const [dragging, setDragging] = useState(false);

  const [showWakeupNotice, setShowWakeupNotice] = useState(false);


  // =====================================================
  // SERVER WAKEUP NOTICE (same message and session key)
  // =====================================================

  useEffect(() => {

    const alreadyShown =
      sessionStorage.getItem("server_wakeup_popup_shown");

    if (!alreadyShown) {

      setShowWakeupNotice(true);

      sessionStorage.setItem("server_wakeup_popup_shown", "true");
    }

  }, []);


  // =====================================================
  // LOAD A FILE (picker or drag-and-drop)
  // =====================================================

  const loadFile = async (file) => {

    if (!file) return;

    if (!file.type.startsWith("image/")) {

      toast.error("Please upload an image file.");

      return;
    }

    try {

      setError(null);

      setStage({ current: null, failed: null });

      setImageFile(file);

      const base64Img = await fileToBase64(file);

      setPreviewURL(base64Img);

    } catch (err) {

      console.error(err);

      toast.error("Failed to preview image.");
    }
  };

  const handleUpload = async (e) => {

    const file = e.target.files[0];

    // Reset so choosing the same file again still triggers onChange.
    e.target.value = "";

    await loadFile(file);
  };

  const handleDragOver = (e) => {

    e.preventDefault();

    if (!loading) setDragging(true);
  };

  const handleDragLeave = (e) => {

    if (!e.currentTarget.contains(e.relatedTarget)) setDragging(false);
  };

  const handleDrop = async (e) => {

    e.preventDefault();

    setDragging(false);

    if (loading) return;

    await loadFile(e.dataTransfer.files?.[0]);
  };


  // =====================================================
  // HANDLE ANALYSIS
  // =====================================================

  const handleAnalyze = useCallback(async () => {

    if (inFlightRef.current) return;

    if (!imageFile) {

      toast.error("Please upload an image.");

      return;
    }

    inFlightRef.current = true;

    let currentStage = "optimizing";

    try {

      setLoading(true);

      setError(null);

      setStage({ current: "optimizing", failed: null });

      const optimizedImage = await optimizeImage(imageFile);

      currentStage = "analyzing";

      setStage({ current: "analyzing", failed: null });

      const analysisData = await analyzeImage(optimizedImage);

      currentStage = "preparing";

      setStage({ current: "preparing", failed: null });

      const {
        skin_tone_label,
        tone_label,
        tone_undertone,
        confidence,
        face_id,
        tone_season,
        suitable_colors,
        avoid_colors,
        face_shape,
        primary_face_shape,
        secondary_face_shape,
        face_shape_confidence
      } = analysisData;

      if (face_id !== 1) {

        throw new Error("Face detection failed.");
      }

      const base64Img = await fileToBase64(optimizedImage);

      // Same structure as before: Results and the chatbot read these keys.
      const result = {
        imageSrc: base64Img,
        skinTone: skin_tone_label,
        faceShape: face_shape,
        primaryFaceShape: primary_face_shape,
        secondaryFaceShape: secondary_face_shape,
        faceShapeConfidence: face_shape_confidence,
        toneSeason: tone_season,
        toneUndertone: tone_undertone,
        toneLabel: tone_label,
        confidence,
        suitableColors: suitable_colors,
        avoidColors: avoid_colors
      };

      localStorage.setItem("analysisResult", JSON.stringify(result));

      toast.success("Analysis completed!");

      navigate("/results");

    } catch (err) {

      console.error(err);

      const backendError =
        err.response?.data?.detail ||
        err.response?.data?.message ||
        err.message ||
        "Analysis failed.";

      setStage({ current: null, failed: currentStage });

      setError(backendError);

      toast.error(backendError);

    } finally {

      inFlightRef.current = false;

      setLoading(false);
    }

  }, [imageFile, navigate]);


  // =====================================================
  // KEYBOARD ANALYZE (Enter outside form controls/buttons)
  // =====================================================

  useEffect(() => {

    const handleKeyDown = (e) => {

      if (e.key !== "Enter" || e.defaultPrevented) return;

      const tag = e.target.tagName;

      // Buttons/links handle Enter themselves; skip to avoid a double submit.
      if (["INPUT", "TEXTAREA", "BUTTON", "A", "SELECT"].includes(tag)) return;

      if (!imageFile || inFlightRef.current) return;

      handleAnalyze();
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => window.removeEventListener("keydown", handleKeyDown);

  }, [imageFile, handleAnalyze]);


  const stageIndex = (id) => STAGES.findIndex((s) => s.id === id);

  const activeIndex = stageIndex(stage.current ?? stage.failed);

  const showStages = loading || Boolean(stage.failed);


  return (

    <section className="bg-background px-4 pt-10 pb-16 font-body text-primary md:px-8">

      <div className="mx-auto grid max-w-[1100px] gap-10 lg:grid-cols-[1fr_1.1fr] lg:items-start">

        {/* ---------- Intro, tips ---------- */}

        <div>

          <p className="m-0 text-xs font-semibold tracking-[0.2em] text-secondary uppercase">
            New analysis
          </p>

          <h1 className="mt-3 mb-0 font-editorial text-4xl leading-tight font-medium md:text-5xl">
            Welcome, Style Explorer!
          </h1>

          <p className="mt-4 mb-0 flex items-start gap-2 text-base text-secondary italic">
            <span aria-hidden="true" className="mt-1 shrink-0 text-sm">{quote.icon}</span>
            <span>{quote.text}</span>
          </p>

          <p className="mt-6 mb-0 text-base leading-relaxed">
            Upload a clear image to discover your skin tone, face shape, and
            styling palette.
          </p>

          {showWakeupNotice && (

            <Card tone="highlight" padding="sm" className="mt-6" role="status">

              <p className="m-0 font-semibold">Warming Up…</p>

              <p className="mt-1 mb-0 text-sm">
                This project runs on free Render hosting. First request may take up to 1 minute.
              </p>

              <Button
                size="sm"
                variant="secondary"
                className="mt-3"
                onClick={() => setShowWakeupNotice(false)}
              >
                Got it
              </Button>

            </Card>
          )}

          <Card tone="calm" padding="md" className="mt-6">

            <h2 className="m-0 font-editorial text-2xl leading-tight font-medium">
              Photo tips
            </h2>

            <ul className="m-0 mt-3 flex list-none flex-col gap-2 p-0 text-sm">
              {PHOTO_TIPS.map((tip) => (
                <li key={tip} className="flex items-start gap-2">
                  <FiCheck aria-hidden="true" className="mt-0.5 shrink-0" />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>

          </Card>

        </div>


        {/* ---------- Upload and analyse ---------- */}

        <Card padding="lg">

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            onDragOver={handleDragOver}
            onDragEnter={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            disabled={loading}
            aria-describedby="upload-help"
            className={`ag-focusable flex w-full cursor-pointer flex-col items-center justify-center gap-3 rounded-md border-2 border-dashed p-6 text-center font-body text-primary transition-colors duration-150 motion-reduce:transition-none disabled:cursor-not-allowed ${
              dragging ? "border-strong bg-surface-muted" : "border-subtle bg-background hover:bg-hover"
            } ${previewURL ? "min-h-[320px]" : "min-h-[280px]"}`}
          >
            {previewURL ? (
              <>
                <img
                  src={previewURL}
                  alt="Selected photo preview"
                  className="max-h-[360px] w-auto max-w-full rounded-sm object-contain"
                />
                <span className="inline-flex items-center gap-2 text-sm font-medium">
                  <FiImage aria-hidden="true" /> Change photo
                </span>
              </>
            ) : (
              <>
                <FiUploadCloud aria-hidden="true" className="text-4xl" />
                <span className="text-base font-medium">
                  Click or drag image to upload
                </span>
              </>
            )}
          </button>

          <p id="upload-help" className="mt-2 mb-0 text-center text-xs text-secondary">
            JPG or PNG work best. Your photo is optimised in the browser before upload.
          </p>

          <input
            type="file"
            accept="image/*"
            hidden
            ref={fileInputRef}
            onChange={handleUpload}
            data-testid="analysis-file-input"
          />

          {showStages && (

            <ol
              aria-label="Analysis progress"
              aria-live="polite"
              className="m-0 mt-6 flex list-none flex-col gap-2 p-0"
            >
              {STAGES.map((s, i) => {

                const failed = stage.failed === s.id;

                const done = !failed && activeIndex > i;

                const current = !failed && stage.current === s.id;

                return (
                  <li key={s.id} className="flex items-center gap-3 text-sm">

                    <span
                      aria-hidden="true"
                      className={`inline-flex size-6 shrink-0 items-center justify-center rounded-pill border text-xs ${
                        failed
                          ? "border-danger text-danger"
                          : done
                            ? "border-accent bg-accent text-on-accent"
                            : current
                              ? "border-strong text-primary"
                              : "border-subtle text-secondary"
                      }`}
                    >
                      {failed ? "!" : done ? <FiCheck /> : i + 1}
                    </span>

                    <span className={current || failed ? "font-semibold" : done ? "" : "text-secondary"}>
                      {s.label}
                      {current && "…"}
                    </span>

                    <span className="ag-visually-hidden">
                      {failed ? "failed" : done ? "done" : current ? "in progress" : "pending"}
                    </span>

                  </li>
                );
              })}
            </ol>
          )}

          {error && !loading && (

            <ErrorState
              className="mt-6"
              title="Analysis failed"
              message={error}
              onRetry={imageFile ? handleAnalyze : undefined}
            />
          )}

          <Button
            size="lg"
            fullWidth
            className="mt-6"
            loading={loading}
            disabled={!imageFile}
            onClick={handleAnalyze}
          >
            {loading ? "Analyzing…" : "Analyze"}
          </Button>

        </Card>

      </div>

    </section>
  );
};

export default Analysis;
