import { ColorSwatch } from "../ui";

// Palette grid built on the P0 ColorSwatch (name + HEX always shown as text).
// `colors` must be [{ hex, name }] — use toColorList() from reportHelpers to
// normalise saved-history data.
const ColorPalette = ({
  title,
  description = "",
  colors = [],
  emptyText = "No colours available.",
  headingLevel = "h2"
}) => {
  const Heading = headingLevel;
  const list = Array.isArray(colors) ? colors : [];

  return (
    <section className="font-body text-primary">
      <Heading className="m-0 font-editorial text-2xl leading-tight font-medium">
        {title}
      </Heading>

      {description && (
        <p className="mt-1 mb-0 text-sm text-secondary">{description}</p>
      )}

      {list.length > 0 ? (
        <ul className="m-0 mt-4 grid list-none grid-cols-[repeat(auto-fill,minmax(88px,1fr))] gap-4 p-0">
          {list.map((color, index) => (
            <li key={`${color.hex}-${index}`} className="min-w-0">
              <ColorSwatch hex={color.hex} name={color.name} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 mb-0 text-sm text-secondary">{emptyText}</p>
      )}
    </section>
  );
};

export default ColorPalette;
