import React, {
  useRef,
  useState
} from "react";

import {
  toast
} from "react-toastify";

import {
  formatDate,
  toColorList
} from "../../utils/reportHelpers";

import {
  shareReport
} from "../../utils/shareReport";

import downloadReportPdf from "../../utils/downloadReportPdf";

// Atelier lookbook spread (U4). The same markup is captured for the PDF;
// downloadReportPdf.js stacks the two pages for A4.
import "./StyledReport.css";


// Splits the record name so its last word can take the italic accent.
const splitTitle = (name) => {

  const words = name.trim().split(/\s+/);

  if (words.length < 2) return ["", name];

  return [`${words.slice(0, -1).join(" ")} `, words[words.length - 1]];
};


const ColourGrid = ({ colors, label }) => (

  colors.length > 0 ? (

    <ul className="at-rep-grid" aria-label={label}>
      {colors.map((color, index) => (
        <li key={`${color.hex}-${index}`} className="at-rep-grid__item">
          <span
            className="at-rep-grid__swatch"
            style={{ background: color.hex }}
            aria-hidden="true"
          />
          <span className="at-rep-grid__name" title={color.hex}>
            {color.name || color.hex}
          </span>
        </li>
      ))}
    </ul>

  ) : (

    <p className="at-small at-rep-grid__none">No colours saved.</p>
  )
);


const StyledReport = ({
  report,
  reportRef
}) => {

  const localRef = useRef(null);

  const containerRef = reportRef || localRef;

  const [downloading, setDownloading] = useState(false);

  const suitable = toColorList(
    report.suitableColors || report.colors,
    report.suitableColorsName || report.colorsName
  );

  const avoid = toColorList(
    report.avoidColors,
    report.avoidColorsName
  );

  const faceShape = report.faceShape || report.primaryFaceShape;


  const handleDownload = async () => {

    if (downloading) return;

    try {

      setDownloading(true);

      const safeName = (report.analysisName || "report")
        .replace(/[^a-z0-9-_ ]/gi, "")
        .trim()
        .replace(/\s+/g, "-")
        .toLowerCase() || "report";

      const { omittedImages } = await downloadReportPdf(
        containerRef.current,
        `angelic-${safeName}.pdf`
      );

      if (omittedImages > 0) {

        toast.info("PDF downloaded. Your photo couldn't be included.");

      } else {

        toast.success("PDF downloaded.");
      }

    } catch (err) {

      console.error(err);

      toast.error("Couldn't create the PDF. Please try again.");

    } finally {

      setDownloading(false);
    }
  };


  const name = report.analysisName || "Personal palette";

  const [titleLead, titleAccent] = splitTitle(name);

  const savedOn = formatDate(report.createdAt);


  return (

    <div className="at-rep">

      {/* Everything inside this container is included in the PDF. */}

      <article
        ref={containerRef}
        aria-labelledby="report-title"
        className="at-rep-spread"
      >

        <section className="at-rep-pg" aria-label="Portrait and details">

          <p className="at-label">Angelic · personal colour report</p>

          <h1 id="report-title" className="at-h1 at-rep-pg__title">
            {titleLead}<em className="at-accent">{titleAccent}</em>
          </h1>

          <div className="at-rep-photo">
            {report.imageUrl ? (
              <img
                src={report.imageUrl}
                alt={`Photo used for “${name}”`}
                className="at-rep-photo__img"
              />
            ) : (
              <span className="at-rep-photo__none">No photo</span>
            )}
          </div>

          {report.imageUrl && (
            <p className="at-rep-photo__note">Full uploaded photo, scaled to fit</p>
          )}

          <dl className="at-rep-facts">

            <div>
              <dt>Skin tone</dt>
              <dd>{report.skinTone || "Not available"}</dd>
            </div>

            <div>
              <dt>Face shape</dt>
              <dd>{faceShape || "Not available"}</dd>
              {faceShape && (
                <dd className="at-rep-facts__est">
                  <span className="at-chip at-chip--est">AI estimate</span>
                </dd>
              )}
            </div>

            <div>
              <dt>Palette</dt>
              <dd>{suitable.length} {suitable.length === 1 ? "shade" : "shades"}</dd>
            </div>

            <div>
              <dt>Saved</dt>
              <dd>{savedOn}</dd>
            </div>

          </dl>

          <footer className="at-rep-foot">
            <span>Style is confidence made visible</span>
            <span aria-hidden="true">01</span>
          </footer>

        </section>


        <section className="at-rep-pg" aria-label="Colours">

          <h2 className="at-label at-rep-pg__label">Wear</h2>

          <ColourGrid colors={suitable} label="Colours to wear" />

          <h2 className="at-label at-rep-pg__label">Avoid</h2>

          <ColourGrid colors={avoid} label="Colours to avoid" />

          <footer className="at-rep-foot">
            <span>AI estimates · not professional advice</span>
            <span aria-hidden="true">02</span>
          </footer>

        </section>

      </article>


      <div className="at-rep-actions">

        <button
          type="button"
          className="at-btn at-btn--ghost"
          onClick={() => shareReport(report._id)}
        >
          <span aria-hidden="true">↗</span> Share link
        </button>

        <button
          type="button"
          className="at-btn at-btn--primary"
          onClick={handleDownload}
          disabled={downloading}
          aria-busy={downloading || undefined}
        >
          <span aria-hidden="true">↓</span>
          {downloading ? "Preparing PDF…" : "Download PDF"}
        </button>

      </div>

    </div>
  );
};

export default StyledReport;
