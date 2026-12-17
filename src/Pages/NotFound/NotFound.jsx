import { Link } from "react-router-dom";

// Rendered for unmatched routes only (catch-all route in App.jsx).
const NotFound = () => {
  return (
    <section
      aria-labelledby="not-found-title"
      className="flex min-h-[70vh] items-center justify-center bg-background px-4 py-16 font-body text-primary"
    >
      <div className="max-w-[560px] text-center">
        <p className="m-0 text-xs font-semibold tracking-[0.2em] text-secondary uppercase">
          Error 404
        </p>
        <h1
          id="not-found-title"
          className="mt-4 mb-0 font-editorial text-4xl leading-tight font-medium md:text-5xl"
        >
          This page isn't in our collection
        </h1>
        <p className="mt-4 mb-0 text-base leading-relaxed text-secondary">
          The link may be outdated, or the address may have been typed
          incorrectly.
        </p>
        <Link
          to="/"
          className="ag-focusable mt-8 inline-flex min-h-11 items-center justify-center rounded-pill bg-accent px-6 text-sm font-medium text-on-accent no-underline transition-colors duration-150 hover:bg-accent-hover motion-reduce:transition-none"
        >
          Back to Home
        </Link>
      </div>
    </section>
  );
};

export default NotFound;
