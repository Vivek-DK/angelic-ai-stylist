import React, {
  useCallback,
  useEffect,
  useRef,
  useState
} from "react";

import "./Analysis.css";

import {
  FiArrowUp,
  FiCheck,
  FiSlash,
  FiSun,
  FiUser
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
  ErrorState
} from "../../Components/ui";


const PHOTO_TIPS = [
  { icon: <FiSun />, title: "Soft daylight", text: "Even, natural light without coloured lights or strong shadows." },
  { icon: <FiUser />, title: "Face the camera", text: "Straight on, with your forehead and jawline visible." },
  { icon: <FiSlash />, title: "No filters", text: "Filters change your skin colour." },
  { icon: "1", title: "Just you", text: "One person in the photo." }
];

// Decorative dots orbiting the upload button (brand + sample palette colours).
const ORBIT_DOTS = ["#6D1F4E", "#0F52BA", "#50C878", "#E0115F", "#E2725B", "#8F6420"];

// Stages follow the real processing steps; nothing advances on a timer.
const STAGES = [
  { id: "optimizing", label: "Optimising image" },
  { id: "analyzing", label: "Reading skin tone and face shape" },
  { id: "preparing", label: "Preparing your palette" }
];


const Analysis = () => {

  const navigate = useNavigate();

  const fileInputRef = useRef(null);

  // Guards against duplicate submissions (button, Enter key, retry).
  const inFlightRef = useRef(false);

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

  const stagesLabel = loading
    ? "Analysing your photo"
    : stage.failed
      ? "Analysis stopped"
      : "After you press Analyse";


  return (

    <section className="at-an">

      <div className="at-an__grid">

        {/* ---------- Intro, tips ---------- */}

        <div className="at-an__intro">

          <p className="at-label">New analysis</p>

          <h1 className="at-h1 at-an__title">
            Let's find<br /> your <em className="at-accent">colours</em>
          </h1>

          <p className="at-lead">
            One clear, front-facing photo is all it takes. We read your skin
            tone and face shape, then build your palette.
          </p>

          {showWakeupNotice && (

            <div className="at-an__notice" role="status">

              <p className="at-an__notice-title">Warming Up…</p>

              <p className="at-small">
                This project runs on free Render hosting. First request may take up to 1 minute.
              </p>

              <button
                type="button"
                className="at-btn at-btn--ghost at-btn--sm"
                onClick={() => setShowWakeupNotice(false)}
              >
                Got it
              </button>

            </div>
          )}

          <ul className="at-an__tips" aria-label="Photo tips">
            {PHOTO_TIPS.map((tip) => (
              <li key={tip.title} className="at-an__tip">
                <span className="at-an__tip-ic" aria-hidden="true">{tip.icon}</span>
                <div>
                  <b>{tip.title}</b>
                  {tip.text}
                </div>
              </li>
            ))}
          </ul>

        </div>


        {/* ---------- Upload and analyse ---------- */}

        <div className="at-card at-an__upload">

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            onDragOver={handleDragOver}
            onDragEnter={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            disabled={loading}
            aria-describedby="upload-help"
            className={`at-an__drop ${dragging ? "is-dragging" : ""} ${previewURL ? "has-photo" : ""}`.replace(/\s+/g, " ").trim()}
          >
            <span className="at-an__orbit" aria-hidden="true">
              {ORBIT_DOTS.map((c, i) => {
                const a = (i * Math.PI) / 3;
                return (
                  <i
                    key={c}
                    style={{
                      backgroundColor: c,
                      transform: `translate(${Math.cos(a) * 36}px, ${Math.sin(a) * 36}px)`
                    }}
                  />
                );
              })}
              <b><FiArrowUp /></b>
            </span>

            <span className="at-h3 at-an__drop-title">
              {previewURL ? "Change photo" : "Drop your photo here"}
            </span>

            <span id="upload-help" className="at-small at-an__drop-help">
              or <u>browse</u> · JPG or PNG work best. Your photo is optimised in
              the browser before upload.
            </span>
          </button>

          <input
            type="file"
            accept="image/*"
            hidden
            ref={fileInputRef}
            onChange={handleUpload}
            data-testid="analysis-file-input"
          />

          {previewURL && (

            <div className="at-an__scan-wrap">

              <div className={`at-an__scan ${loading ? "is-scanning" : ""}`.trim()}>
                <img src={previewURL} alt="Selected photo preview" />
              </div>

              <div className="at-an__side">

                <p className="at-label at-an__stages-label">{stagesLabel}</p>

                <ol
                  aria-label="Analysis progress"
                  aria-live="polite"
                  className="at-an__stages"
                >
                  {STAGES.map((s, i) => {

                    const failed = stage.failed === s.id;

                    const done = !failed && activeIndex > i;

                    const current = !failed && stage.current === s.id;

                    const state = failed ? "failed" : done ? "done" : current ? "now" : "wait";

                    return (
                      <li key={s.id} className={`at-an__stg is-${state}`}>

                        <i aria-hidden="true">
                          {failed ? "!" : done ? <FiCheck /> : null}
                        </i>

                        <span>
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

                <button
                  type="button"
                  className="at-btn at-btn--primary at-an__go"
                  disabled={!imageFile || loading}
                  aria-busy={loading || undefined}
                  onClick={handleAnalyze}
                >
                  {loading && <span className="at-an__spinner" aria-hidden="true" />}
                  {loading ? "Analysing…" : "Analyse"}
                </button>

              </div>

            </div>
          )}

          {error && !loading && (

            <ErrorState
              className="at-an__error"
              title="Analysis failed"
              message={error}
              onRetry={imageFile ? handleAnalyze : undefined}
            />
          )}

        </div>

      </div>

    </section>
  );
};

export default Analysis;
