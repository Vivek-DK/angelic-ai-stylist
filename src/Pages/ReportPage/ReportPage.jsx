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
  ErrorState,
  Skeleton
} from "../../Components/ui";

// Sand page behind the report spread (U4).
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
      <section aria-busy="true" className="at-rep-page">

        <span className="ag-visually-hidden">Loading report…</span>

        <div className="at-rep-page__skel" aria-hidden="true">
          <div className="at-rep-page__skel-pg">
            <Skeleton variant="text" lines={2} width="60%" />
            <Skeleton height="290px" />
            <Skeleton variant="text" lines={3} />
          </div>
          <div className="at-rep-page__skel-pg">
            <Skeleton variant="text" lines={1} width="30%" />
            <Skeleton height="180px" />
            <Skeleton height="110px" />
          </div>
        </div>

      </section>
    );
  }


  if (!report) {

    return (
      <section className="at-rep-page">

        <div className="at-rep-page__missing">

          <ErrorState
            title="Report not found"
            message="This report may have been deleted, or it belongs to another account."
          />

          <Link to="/dashboard" className="at-btn at-btn--ghost">
            Go to your lookbook
          </Link>

        </div>

      </section>
    );
  }


  return (
    <section className="at-rep-page">
      <StyledReport report={report} />
    </section>
  );
};

export default ReportPage;
