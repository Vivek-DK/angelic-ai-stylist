import React, {
  useEffect,
  useState
} from "react";

import {
  Link,
  useParams
} from "react-router-dom";

import StyledReport
from "../../Components/StyledReport/StyledReport";

import {
  fetchSingleHistory
} from "../../services/historyService";

import {
  Card,
  ErrorState,
  Skeleton
} from "../../Components/ui";

// Legacy stylesheet stays imported until the later CSS cleanup.
import "./ReportPage.css";


const ReportPage = () => {

  const { id } = useParams();

  const [report, setReport] = useState(null);

  const [loading, setLoading] = useState(true);


  // ======================================
  // LOAD REPORT (same API call and access rules)
  // ======================================

  useEffect(() => {

    const loadReport = async () => {

      try {

        setLoading(true);

        const reportData = await fetchSingleHistory(id);

        setReport(reportData || null);

      } catch (err) {

        console.error(err);

        setReport(null);

      } finally {

        setLoading(false);
      }
    };

    loadReport();

  }, [id]);


  if (loading) {

    return (
      <section
        aria-busy="true"
        className="bg-background px-4 pt-10 pb-16 font-body text-primary md:px-8"
      >
        <span className="ag-visually-hidden">Loading report…</span>

        <Card padding="lg" className="mx-auto max-w-[860px]">
          <Skeleton variant="text" lines={2} width="50%" />
          <div className="mt-6">
            <Skeleton height="280px" />
          </div>
          <div className="mt-6">
            <Skeleton variant="text" lines={3} />
          </div>
        </Card>
      </section>
    );
  }


  if (!report) {

    return (
      <section className="bg-background px-4 pt-10 pb-16 font-body text-primary md:px-8">

        <div className="mx-auto max-w-[640px]">

          <ErrorState
            title="Report not found"
            message="This report may have been deleted, or it belongs to another account."
          />

          <Link
            to="/dashboard"
            className="ag-focusable mt-6 inline-flex min-h-11 items-center justify-center rounded-pill border border-strong px-6 text-sm font-medium text-primary no-underline transition-colors duration-150 hover:bg-hover motion-reduce:transition-none"
          >
            Go to Overview
          </Link>

        </div>

      </section>
    );
  }


  return (
    <section className="bg-background px-4 pt-10 pb-16 md:px-8">
      <StyledReport report={report} />
    </section>
  );
};

export default ReportPage;
