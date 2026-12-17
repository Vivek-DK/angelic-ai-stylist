import React, {
  useRef,
  useState
} from "react";

import {
  FiDownload,
  FiShare2
} from "react-icons/fi";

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

import ColorPalette from "../ColorPalette/ColorPalette";

import {
  Button,
  Chip
} from "../ui";

// Legacy stylesheet stays imported until the later CSS cleanup.
import "./StyledReport.css";


const Detail = ({ label, value, children }) => (

  <div className="rounded-md bg-surface-muted p-4">

    <p className="m-0 text-xs font-semibold tracking-[0.12em] text-secondary uppercase">
      {label}
    </p>

    <p className="mt-2 mb-0 font-editorial text-2xl leading-tight font-medium">
      {value || "Not available"}
    </p>

    {children}

  </div>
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


  return (

    <div className="mx-auto max-w-[860px] font-body text-primary">

      {/* Everything inside this container is included in the PDF. */}

      <article
        ref={containerRef}
        aria-labelledby="report-title"
        className="rounded-lg border border-subtle bg-surface p-6 md:p-10"
      >

        <header className="border-b border-subtle pb-6 text-center">

          <p className="m-0 font-editorial text-xl font-semibold tracking-[0.12em] uppercase">
            Angelic
          </p>

          <h1
            id="report-title"
            className="mt-3 mb-0 font-editorial text-4xl leading-tight font-medium"
          >
            Personalised colour report
          </h1>

          <p className="mt-2 mb-0 text-sm text-secondary">
            {report.analysisName} · {formatDate(report.createdAt)}
          </p>

        </header>


        <div className="mt-8 grid gap-6 md:grid-cols-[240px_1fr] md:items-start">

          {report.imageUrl ? (

            <img
              src={report.imageUrl}
              alt="Analysed photo"
              className="mx-auto block h-auto w-full max-w-[240px] rounded-md object-cover"
            />

          ) : (

            <div className="mx-auto flex aspect-[3/4] w-full max-w-[240px] items-center justify-center rounded-md bg-surface-muted text-sm text-secondary">
              No photo
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">

            <Detail label="Skin tone" value={report.skinTone} />

            <Detail label="Face shape" value={faceShape}>

              <div className="mt-3">
                <Chip>AI estimate</Chip>
              </div>

            </Detail>

            <Detail label="Date" value={formatDate(report.createdAt)} />

          </div>

        </div>


        <div className="mt-10 grid gap-10">

          <ColorPalette
            title="Suitable colours"
            colors={suitable}
          />

          <ColorPalette
            title="Colours to avoid"
            colors={avoid}
          />

        </div>


        <footer className="mt-10 border-t border-subtle pt-6 text-center">

          <p className="m-0 font-editorial text-xl italic">
            “Style is confidence made visible.”
          </p>

          <p className="mt-3 mb-0 text-xs text-secondary">
            Results are AI estimates. Face-shape detection is experimental and
            can be wrong.
          </p>

        </footer>

      </article>


      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">

        <Button
          variant="secondary"
          leadingIcon={<FiShare2 />}
          onClick={() => shareReport(report._id)}
        >
          Share Report
        </Button>

        <Button
          leadingIcon={<FiDownload />}
          loading={downloading}
          onClick={handleDownload}
        >
          {downloading ? "Preparing PDF…" : "Download PDF"}
        </Button>

      </div>

    </div>
  );
};

export default StyledReport;
