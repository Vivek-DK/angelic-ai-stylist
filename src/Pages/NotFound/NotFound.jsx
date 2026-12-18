import { Link } from "react-router-dom";

import { PaintChip } from "../../Components/Atelier";
import "./NotFound.css";

// Rendered for unmatched routes only (catch-all route in App.jsx).
const NotFound = () => {
  return (
    <section aria-labelledby="not-found-title" className="at-nf">
      <div>
        <PaintChip name="Muted Lavender" hex="#D8BFD8" className="at-nf__chip" aria-hidden="true" />
        <p className="at-label">Error 404</p>
        <h1 id="not-found-title" className="at-h1" style={{ margin: "12px 0 10px" }}>
          This page is <em className="at-accent">out of season</em>
        </h1>
        <p className="at-body">The link may be old, or the page has moved.</p>
        <div className="at-nf__actions">
          <Link to="/" className="at-btn at-btn--primary">Back home</Link>
          <Link to="/analysis" className="at-btn at-btn--ghost">New analysis</Link>
        </div>
      </div>
    </section>
  );
};

export default NotFound;
