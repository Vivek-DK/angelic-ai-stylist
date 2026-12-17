import {
  toast
} from "react-toastify";

// Shares a saved report link. Uses the native share sheet when available,
// otherwise copies the link. Cancelling the share sheet is silent — no
// "copied" message is shown unless the link was actually copied.
export const shareReport =
  async (reportId) => {

    const url =

      `${window.location.origin}/report/${reportId}`;

    if (
      navigator.share
    ) {

      try {

        await navigator.share({

          title:
            "ANGELIC AI Report",

          text:
            "Check out my AI fashion analysis report.",

          url
        });

        return "shared";

      } catch (err) {

        if (
          err?.name === "AbortError"
        ) {

          return "cancelled";
        }

        console.error(err);

        // Fall through to copying the link.
      }
    }

    try {

      await navigator.clipboard.writeText(
        url
      );

      toast.success(
        "Report link copied."
      );

      return "copied";

    } catch (err) {

      console.error(err);

      toast.error(
        "Couldn't copy the link. Please copy it from the address bar."
      );

      return "failed";
    }
  };
