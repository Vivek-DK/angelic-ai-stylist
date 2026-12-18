// A named colour card (colour block + name + hex), as in the paint-chip
// carousel, fan, floaters and 404. Decorative unless `name` is shown.
const PaintChip = ({ name, hex, showLabel = true, className = "", style, ...rest }) => (
  <div className={`at-pchip ${className}`.trim()} style={style} {...rest}>
    <div className="at-pchip__c" style={{ background: hex }} />
    {showLabel && (
      <div className="at-pchip__n">
        {name}
        <span>{hex}</span>
      </div>
    )}
  </div>
);

export default PaintChip;
