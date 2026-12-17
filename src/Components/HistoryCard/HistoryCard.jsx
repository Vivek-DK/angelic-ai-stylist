import {
  FiExternalLink,
  FiShare2,
  FiTrash2
} from "react-icons/fi";

import {
  formatDate,
  toColorList
} from "../../utils/reportHelpers";

import {
  Button,
  Card,
  Chip,
  ColorSwatch
} from "../ui";


// One saved analysis on the Overview (Dashboard) page.
// Data shape: history entry from GET /api/history/all.
const SwatchRow = ({ label, colors }) => (

  <div>

    <p className="m-0 text-xs font-semibold tracking-[0.12em] text-secondary uppercase">
      {label}
    </p>

    <ul className="m-0 mt-2 flex list-none flex-wrap gap-3 p-0">
      {colors.map((color, index) => (
        <li key={`${color.hex}-${index}`}>
          <ColorSwatch hex={color.hex} name={color.name} size="sm" />
        </li>
      ))}
    </ul>

  </div>
);


const HistoryCard = ({
  entry,
  deleting = false,
  onView,
  onShare,
  onDelete
}) => {

  const suitable = toColorList(entry.colors, entry.colorsName);

  const avoid = toColorList(entry.avoidColors, entry.avoidColorsName);

  const name = entry.analysisName || "Untitled analysis";

  return (

    <Card as="article" padding="none" className="flex w-full flex-col overflow-hidden">

      {entry.imageUrl ? (

        <img
          src={entry.imageUrl}
          loading="lazy"
          alt={`Photo used for “${name}”`}
          className="block aspect-[4/3] w-full bg-surface-muted object-cover"
        />

      ) : (

        <div className="flex aspect-[4/3] w-full items-center justify-center bg-surface-muted text-sm text-secondary">
          No photo
        </div>
      )}

      <div className="flex flex-1 flex-col gap-4 p-5">

        <div>

          <h2 className="m-0 font-editorial text-2xl leading-tight font-medium break-words">
            {name}
          </h2>

          <p className="mt-1 mb-0 text-sm text-secondary">
            {formatDate(entry.createdAt)}
          </p>

        </div>

        <dl className="m-0 grid grid-cols-2 gap-3 text-sm">

          <div>
            <dt className="text-xs font-semibold tracking-[0.12em] text-secondary uppercase">Skin tone</dt>
            <dd className="m-0 mt-1 font-medium">{entry.skinTone || "N/A"}</dd>
          </div>

          <div>
            <dt className="text-xs font-semibold tracking-[0.12em] text-secondary uppercase">Face shape</dt>
            <dd className="m-0 mt-1 font-medium">
              {entry.faceShape || "N/A"}
              {entry.faceShape && (
                <span className="mt-1 block">
                  <Chip>AI estimate</Chip>
                </span>
              )}
            </dd>
          </div>

        </dl>

        {suitable.length > 0 && (
          <SwatchRow label="Suitable colours" colors={suitable} />
        )}

        {avoid.length > 0 && (
          <SwatchRow label="Colours to avoid" colors={avoid} />
        )}

        <div className="mt-auto flex flex-wrap gap-2 border-t border-subtle pt-4">

          <Button
            size="sm"
            leadingIcon={<FiExternalLink />}
            onClick={() => onView(entry)}
          >
            View Report
          </Button>

          <Button
            size="sm"
            variant="secondary"
            leadingIcon={<FiShare2 />}
            onClick={() => onShare(entry)}
          >
            Share
          </Button>

          <Button
            size="sm"
            variant="danger"
            leadingIcon={<FiTrash2 />}
            loading={deleting}
            onClick={() => onDelete(entry)}
            aria-label={`Delete ${name}`}
          >
            {deleting ? "Deleting…" : "Delete"}
          </Button>

        </div>

      </div>

    </Card>
  );
};

export default HistoryCard;
