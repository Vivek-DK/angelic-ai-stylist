import "./ColorSwatch.css";

const HEX_PATTERN = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

// Shows a colour with its name and hex as text, so the information never
// depends on colour alone. Labels sit outside the colour block, keeping them
// readable on light colours such as white or cream.
const ColorSwatch = ({
  hex,
  name = "",
  size = "md",
  showHex = true,
  className = ""
}) => {
  const isValid = typeof hex === "string" && HEX_PATTERN.test(hex.trim());
  const value = isValid ? hex.trim().toUpperCase() : null;

  return (
    <figure className={`ag-swatch ag-swatch--${size} ${className}`.trim()}>
      <span
        className={`ag-swatch__chip ${value ? "" : "ag-swatch__chip--empty"}`.trim()}
        style={value ? { backgroundColor: value } : undefined}
        aria-hidden="true"
      />
      <figcaption className="ag-swatch__caption">
        <span className="ag-swatch__name">{name || (value ? "Colour" : "Unknown colour")}</span>
        {showHex && <span className="ag-swatch__hex">{value || "—"}</span>}
      </figcaption>
    </figure>
  );
};

export default ColorSwatch;
