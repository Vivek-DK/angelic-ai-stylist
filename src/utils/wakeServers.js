import { toast } from "react-toastify";

// Free Render instances sleep after ~15 minutes idle and can take a minute or two
// to start. Ping both backends as soon as the site opens, so they are
// usually awake by the time the visitor logs in or uploads a photo. If they
// are still starting after a few seconds, show a notice until they answer.
// Pings only happen on real visits, so they use no extra Render hours.

const NODE_API =
  import.meta.env.VITE_NODE_API_URL || "http://localhost:5000";

const PYTHON_API =
  import.meta.env.VITE_PYTHON_API_URL || "http://127.0.0.1:8000";

// Cheap GET routes that already exist and send CORS headers for the site's
// origin: Node "/" (status text) and FastAPI's built-in docs page.
const PING_URLS = [
  `${NODE_API.replace(/\/+$/, "")}/`,
  `${PYTHON_API.replace(/\/+$/, "")}/docs`,
];

const NOTICE_DELAY_MS = 3000;
const RETRY_DELAY_MS = 3000;
const ATTEMPT_TIMEOUT_MS = 60000;
// The Python service loads its ML models on start; a cold start has taken
// over 90 seconds.
const GIVE_UP_MS = 180000;
const NOTICE_ID = "server-wakeup";

let started = false;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// While an instance is starting, Render may answer 502 or drop the request,
// so keep asking until it answers with a 2xx (or the time runs out).
const pingUntilAwake = async (url, deadline) => {
  while (Date.now() < deadline) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ATTEMPT_TIMEOUT_MS);

    try {
      const response = await fetch(url, { cache: "no-store", signal: controller.signal });
      if (response.ok) return;
    } catch {
      // Not awake yet (or offline); try again.
    } finally {
      clearTimeout(timer);
    }

    await wait(RETRY_DELAY_MS);
  }
};

export const wakeServers = () => {
  if (started) return;
  started = true;

  let done = false;

  const noticeTimer = setTimeout(() => {
    if (done) return;
    toast.info(
      "Starting the servers… This can take a minute or two after a quiet spell (free hosting).",
      { toastId: NOTICE_ID, autoClose: false, closeOnClick: true }
    );
  }, NOTICE_DELAY_MS);

  const deadline = Date.now() + GIVE_UP_MS;

  Promise.all(PING_URLS.map((url) => pingUntilAwake(url, deadline))).then(() => {
    done = true;
    clearTimeout(noticeTimer);
    toast.dismiss(NOTICE_ID);
  });
};
