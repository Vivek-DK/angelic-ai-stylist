import React, {
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState
} from "react";

// Legacy stylesheet stays imported: it still sets global body.dark styling
// and .spin, which other pages rely on until the CSS cleanup phase.
import "./Dashboard.css";

import {
  Link,
  useNavigate
} from "react-router-dom";

import {
  FiInbox,
  FiPlus,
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

import {
  Button,
  Card,
  Dialog,
  EmptyState,
  ErrorState,
  Input,
  Skeleton
} from "../../Components/ui";


const SEARCH_DEBOUNCE_MS = 500;


const CardSkeleton = () => (

  <Card padding="none" className="overflow-hidden">
    <Skeleton height="200px" />
    <div className="flex flex-col gap-4 p-5">
      <Skeleton variant="text" lines={2} />
      <Skeleton height="56px" />
    </div>
  </Card>
);


const Dashboard = () => {

  const navigate = useNavigate();

  const { user, loading } = useContext(UserContext);


  // =========================================
  // STATES
  // =========================================

  const [history, setHistory] = useState([]);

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


  return (

    // pb-32 keeps the last controls clear of the floating chat launcher.
    <section className="bg-background px-4 pt-10 pb-32 font-body text-primary md:px-8">

      <div className="mx-auto max-w-[1200px]">

        <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">

          <div>

            <p className="m-0 text-xs font-semibold tracking-[0.2em] text-secondary uppercase">
              Your saved analyses
            </p>

            <h1 className="mt-3 mb-0 font-editorial text-4xl leading-tight font-medium md:text-5xl">
              Overview
            </h1>

            {!pageLoading && !loadError && (
              <p className="mt-2 mb-0 text-sm text-secondary" aria-live="polite">
                {resultLabel}
              </p>
            )}

          </div>

          <Link
            to="/analysis"
            className="ag-focusable inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-pill bg-accent px-6 text-sm font-medium text-on-accent no-underline transition-colors duration-150 hover:bg-accent-hover motion-reduce:transition-none md:self-auto"
          >
            <FiPlus aria-hidden="true" /> New analysis
          </Link>

        </header>


        {/* Search stays mounted in every state so focus is never lost. */}

        <div className="mt-8 max-w-[520px]">

          <Input
            type="search"
            label="Search analyses"
            placeholder="Search by name…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            autoComplete="off"
          />

          <p className="mt-2 mb-0 min-h-5 text-xs text-secondary" role="status">
            {searchLoading && (
              <span className="inline-flex items-center gap-2">
                <FiSearch aria-hidden="true" /> Searching…
              </span>
            )}
          </p>

        </div>


        <div className="mt-6">

          {pageLoading ? (

            <div aria-busy="true" className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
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

            <Card>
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
                    <Link
                      to="/analysis"
                      className="ag-focusable inline-flex min-h-11 items-center justify-center rounded-pill border border-strong px-6 text-sm font-medium text-primary no-underline transition-colors duration-150 hover:bg-hover motion-reduce:transition-none"
                    >
                      Start an analysis
                    </Link>
                  )
                }
              />
            </Card>

          ) : (

            <ul className="m-0 grid list-none gap-6 p-0 sm:grid-cols-2 xl:grid-cols-3">
              {history.map((entry) => (
                <li key={entry._id} className="flex">
                  <HistoryCard
                    entry={entry}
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
