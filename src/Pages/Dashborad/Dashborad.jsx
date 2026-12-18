import React, {
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState
} from "react";

// Lookbook styles (U4). The legacy global body.dark gradient and .spin
// that used to live here are gone: tokens.css sets the dark background and
// Results.css still defines .spin for its own pages.
import "./Dashboard.css";

import {
  Link,
  useNavigate
} from "react-router-dom";

import {
  FiInbox,
  FiSearch
} from "react-icons/fi";

import { toast } from "react-toastify";

import { UserContext }
from "../../context/UserContext";

import {
  fetchHistory,
  deleteHistory
} from "../../services/historyService";

import socket
from "../../services/socketService";

import { isCanceledRequest } from "../../utils/api";

import { shareReport } from "../../utils/shareReport";

import HistoryCard from "../../Components/HistoryCard/HistoryCard";

import { FACE_SHAPE_PATHS } from "../../Components/Atelier";

import {
  Button,
  Dialog,
  EmptyState,
  ErrorState,
  Skeleton
} from "../../Components/ui";


const SEARCH_DEBOUNCE_MS = 500;


// Approximate tone colours for the stat card dot (decorative only; the
// saved record holds the tone label, not a measured colour).
const TONE_DOTS = {
  Fair: "#F1D3BC",
  Light: "#E3B994",
  Medium: "#C68E6A",
  Olive: "#A47A55",
  Brown: "#7C5238",
  Dark: "#4A3123"
};


const greetingFor = (date) => {

  const hour = date.getHours();

  if (hour < 12) return "Good morning";

  if (hour < 18) return "Good afternoon";

  return "Good evening";
};


const CardSkeleton = () => (

  <div className="at-dash-skel">
    <Skeleton height="190px" />
    <div className="at-dash-skel__bd">
      <Skeleton variant="text" lines={2} />
      <Skeleton height="36px" />
    </div>
  </div>
);


const StatCard = ({ icon, iconClass, value, label }) => (

  <div className="at-dash-stat">

    <span className={`at-dash-stat__ic ${iconClass}`} aria-hidden="true">
      {icon}
    </span>

    <div className="at-dash-stat__txt">
      <b>{value}</b>
      <span>{label}</span>
    </div>

  </div>
);


const Dashboard = () => {

  const navigate = useNavigate();

  const { user, loading } = useContext(UserContext);


  // =========================================
  // STATES
  // =========================================

  const [history, setHistory] = useState([]);

  // Last unfiltered list, so the stat cards don't change while searching.
  const [allHistory, setAllHistory] = useState([]);

  const [pageLoading, setPageLoading] = useState(true);

  const [searchLoading, setSearchLoading] = useState(false);

  const [loadError, setLoadError] = useState(false);

  const [deletingId, setDeletingId] = useState(null);

  const [pendingDelete, setPendingDelete] = useState(null);

  const [search, setSearch] = useState("");

  // True once the first history request has finished; until then typed
  // searches wait, and are applied as soon as it ends.
  const [initialLoadDone, setInitialLoadDone] = useState(false);


  // =========================================
  // REFS
  // =========================================

  const firstLoad = useRef(true);

  const debounceRef = useRef(null);

  // Search term of the most recent request, so finishing the first load
  // doesn't repeat a request for the same term.
  const lastRequestedTerm = useRef("");

  // Latest search term, read by the socket handler without re-subscribing.
  const searchRef = useRef(search);

  useEffect(() => {
    searchRef.current = search;
  }, [search]);


  // =========================================
  // FETCH HISTORY
  // =========================================

  const loadHistory = useCallback(async (searchTerm = "") => {

    lastRequestedTerm.current = searchTerm;

    try {

      if (firstLoad.current) {
        setPageLoading(true);
      } else {
        setSearchLoading(true);
      }

      const response = await fetchHistory(searchTerm);

      setHistory(response || []);

      if (searchTerm.trim() === "") setAllHistory(response || []);

      setLoadError(false);

    } catch (err) {

      // Cancelled by logout / session change: not an error to show.
      if (isCanceledRequest(err)) return;

      console.error(err);

      toast.error("Failed to fetch history.");

      setLoadError(true);

    } finally {

      setPageLoading(false);

      setSearchLoading(false);

      if (firstLoad.current) {
        firstLoad.current = false;
        setInitialLoadDone(true);
      }
    }

  }, []);

  // =========================================
  // INITIAL LOAD
  // =========================================

  useEffect(() => {

    if (loading) return;

    if (!user) {
      navigate("/login");
      return;
    }

    loadHistory();

  }, [loading, user, navigate, loadHistory]);


  // =========================================
  // SEARCH (debounced)
  // =========================================

  useEffect(() => {

    if (!initialLoadDone) return;

    // Already loaded (e.g. the empty term right after the first load).
    if (search === lastRequestedTerm.current) return;

    clearTimeout(debounceRef.current);

    debounceRef.current = setTimeout(() => {
      loadHistory(search);
    }, SEARCH_DEBOUNCE_MS);

    return () => clearTimeout(debounceRef.current);

  }, [search, initialLoadDone, loadHistory]);


  // =========================================
  // SOCKET — one listener per signed-in user
  // =========================================

  useEffect(() => {

    if (!user) return undefined;

    socket.emit("join", user.id);

    const handleAnalysisCompleted = () => {
      loadHistory(searchRef.current);
    };

    socket.on("analysis_completed", handleAnalysisCompleted);

    // Remove only this component's listener.
    return () => {
      socket.off("analysis_completed", handleAnalysisCompleted);
    };

  }, [user, loadHistory]);


  // =========================================
  // DELETE (confirmed through the P0 Dialog)
  // =========================================

  const confirmDelete = async () => {

    const entry = pendingDelete;

    setPendingDelete(null);

    if (!entry) return;

    try {

      setDeletingId(entry._id);

      await deleteHistory(entry._id);

      setHistory((prev) => prev.filter((item) => item._id !== entry._id));

      setAllHistory((prev) => prev.filter((item) => item._id !== entry._id));

      toast.success("Analysis deleted.");

    } catch (err) {

      if (isCanceledRequest(err)) return;

      console.error(err);

      toast.error(err.response?.data?.message || "Delete failed.");

    } finally {

      setDeletingId(null);
    }
  };


  // =========================================
  // VIEW REPORT (same storage + navigation state as before)
  // =========================================

  const handleOpenReport = (entry) => {

    localStorage.setItem("selectedReport", JSON.stringify(entry));

    navigate(`/report/${entry._id}`, {
      state: { report: entry }
    });
  };


  const isSearching = search.trim().length > 0;

  const resultLabel = isSearching
    ? `${history.length} ${history.length === 1 ? "result" : "results"} for “${search.trim()}”`
    : `${history.length} saved ${history.length === 1 ? "analysis" : "analyses"}`;


  // Stat cards, from the unfiltered list (newest first from the API).
  const latest = allHistory[0];

  const latestTone = latest?.skinTone;

  const latestShape = latest?.faceShape;

  const firstName = user?.name?.trim().split(/\s+/)[0];

  const greeting = greetingFor(new Date());


  return (

    <section className="at-dash">

      <div className="at-dash__inner">

        <header className="at-dash__head">

          <div>

            <p className="at-label">
              {firstName ? `${greeting}, ${firstName}` : greeting}
            </p>

            <h1 className="at-h1 at-dash__title">
              Your <em className="at-accent">lookbook</em>
            </h1>

          </div>

          <Link to="/analysis" className="at-btn at-btn--primary">
            <span aria-hidden="true">＋</span> New analysis
          </Link>

        </header>


        {!pageLoading && !loadError && (

          <div className="at-dash-stats">

            <StatCard
              icon="▦"
              iconClass="at-dash-stat__ic--brand"
              value={allHistory.length}
              label={allHistory.length === 1 ? "Saved analysis" : "Saved analyses"}
            />

            <StatCard
              icon={
                TONE_DOTS[latestTone]
                  ? <i className="at-dash-stat__dot" style={{ background: TONE_DOTS[latestTone] }} />
                  : "◐"
              }
              iconClass="at-dash-stat__ic--peach"
              value={latestTone || "—"}
              label="Latest skin tone"
            />

            <StatCard
              icon={
                FACE_SHAPE_PATHS[latestShape]
                  ? (
                    <svg viewBox="0 0 54 68" className="at-dash-stat__shape">
                      <path d={FACE_SHAPE_PATHS[latestShape]} />
                    </svg>
                  )
                  : "◯"
              }
              iconClass="at-dash-stat__ic--sage"
              value={latestShape || "—"}
              label="Latest face shape"
            />

          </div>
        )}


        {/* Search stays mounted in every state so focus is never lost. */}

        <div className="at-dash-search">

          <label className="at-dash-search__field">

            <span className="ag-visually-hidden">Search analyses</span>

            <FiSearch aria-hidden="true" className="at-dash-search__icon" />

            <input
              type="search"
              placeholder="Search by name…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              autoComplete="off"
            />

          </label>

          <p className="at-small at-dash-search__status" role="status" aria-live="polite">
            {searchLoading
              ? "Searching…"
              : !pageLoading && !loadError
                ? resultLabel
                : ""}
          </p>

        </div>


        {pageLoading ? (

          <div aria-busy="true" className="at-dash-grid">
            <span className="ag-visually-hidden">Loading your analyses…</span>
            <CardSkeleton />
            <CardSkeleton />
            <CardSkeleton />
          </div>

        ) : loadError ? (

          <ErrorState
            title="We couldn't load your analyses"
            message="Check your connection and try again."
            onRetry={() => loadHistory(search)}
          />

        ) : history.length === 0 ? (

          <div className="at-dash-empty">
            <EmptyState
              icon={<FiInbox />}
              title="No Analysis Found"
              description={
                isSearching
                  ? `No result for "${search}"`
                  : "Save your first analysis."
              }
              action={
                !isSearching && (
                  <Link to="/analysis" className="at-btn at-btn--ghost">
                    Start an analysis
                  </Link>
                )
              }
            />
          </div>

        ) : (

          <ul className="at-dash-grid">
            {history.map((entry, index) => (
              <li key={entry._id}>
                <HistoryCard
                  entry={entry}
                  index={index}
                  deleting={deletingId === entry._id}
                  onView={handleOpenReport}
                  onShare={(item) => shareReport(item._id)}
                  onDelete={setPendingDelete}
                />
              </li>
            ))}
          </ul>
        )}

      </div>


      <Dialog
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        title="Delete Analysis?"
        description="This action cannot be undone."
        actions={
          <>
            <Button variant="secondary" onClick={() => setPendingDelete(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={confirmDelete}>
              Delete
            </Button>
          </>
        }
      />

    </section>
  );
};

export default Dashboard;
