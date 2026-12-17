import { useState } from "react";
import { useReducedMotion } from "framer-motion";
import { FiArrowRight, FiHeart, FiInbox, FiPlus } from "react-icons/fi";

import {
  Button,
  Card,
  Chip,
  ColorSwatch,
  Dialog,
  EmptyState,
  ErrorState,
  Input,
  Skeleton
} from "../../Components/ui";
import "./DesignSystem.css";

// Development-only preview of the P0 design system. Registered in App.jsx
// only when import.meta.env.DEV is true; never part of the production build.
// All content below is sample content, not analysis results.

const BRAND_COLORS = [
  { name: "Warm Ivory", hex: "#F6F1EA", role: "Main background" },
  { name: "Soft Taupe", hex: "#B39A87", role: "Decorative only (2.4:1, not for text)" },
  { name: "Taupe Ink", hex: "#6E5A4B", role: "Secondary text (5.8:1 on ivory)" },
  { name: "Deep Espresso", hex: "#302923", role: "Text and primary actions (12.7:1)" },
  { name: "Dusty Blush", hex: "#E9D8CF", role: "Secondary surfaces" },
  { name: "Sage", hex: "#DDE8DE", role: "Supporting surfaces" },
  { name: "Butter Yellow", hex: "#F6D978", role: "Colour-analysis highlight only" }
];

const TYPE_SCALE = [
  { token: "--ag-text-5xl", size: "64", sample: "Discover your style", display: true },
  { token: "--ag-text-4xl", size: "48", sample: "Your colour story", display: true },
  { token: "--ag-text-3xl", size: "36", sample: "Seasonal palette", display: true },
  { token: "--ag-text-2xl", size: "28", sample: "Saved analyses", display: true },
  { token: "--ag-text-xl", size: "22", sample: "Section heading in Inter", display: false },
  { token: "--ag-text-lg", size: "18", sample: "Lead paragraph for introductions.", display: false },
  { token: "--ag-text-md", size: "16", sample: "Body text for descriptions and long-form reading.", display: false },
  { token: "--ag-text-sm", size: "14", sample: "Labels, helper text and captions.", display: false },
  { token: "--ag-text-xs", size: "12", sample: "Fine print and metadata", display: false }
];

const SPACING = ["1", "2", "3", "4", "6", "8", "12", "16", "24"];

const SAMPLE_PALETTE = [
  { name: "Camel", hex: "#C19A6B" },
  { name: "Olive", hex: "#708238" },
  { name: "Ivory", hex: "#FFFFF0" },
  { name: "Rust", hex: "#B7410E" },
  { name: "Teal", hex: "#367588" },
  { name: "Invalid sample", hex: "not-a-colour" }
];

const FILTERS = ["All", "Clothing", "Shoes", "Bags", "Accessories"];

const Section = ({ id, title, description, children }) => (
  <section className="ag-ds__section" aria-labelledby={id}>
    <h2 id={id} className="ag-ds__section-title ag-display">{title}</h2>
    {description && <p className="ag-ds__section-description">{description}</p>}
    {children}
  </section>
);

const DesignSystem = () => {
  const reduceMotion = useReducedMotion();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [activeFilter, setActiveFilter] = useState("All");
  const [name, setName] = useState("");
  const [nameError, setNameError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSave = () => {
    if (name.trim().length < 2) {
      setNameError("Enter at least 2 characters.");
      return;
    }
    setNameError("");
    setDialogOpen(false);
  };

  const handleLoadingDemo = () => {
    setLoading(true);
    window.setTimeout(() => setLoading(false), 2000);
  };

  return (
    <main className="ag-root ag-ds">
      <header className="ag-ds__header">
        <p className="ag-ds__eyebrow">Development preview · not shipped to production</p>
        <h1 className="ag-ds__title ag-display">Angelic design system</h1>
        <p className="ag-ds__intro">
          P0 foundations: tokens, typography and shared components. Use the theme
          toggle in the navigation bar to check the warm espresso dark theme. All
          content on this page is sample content.
        </p>
        <p className="ag-ds__status" role="status">
          Reduced motion: <strong>{reduceMotion ? "on (animations minimised)" : "off"}</strong>
        </p>
      </header>

      <Section id="ds-colors" title="Colour" description="Brand palette with intended roles. Contrast ratios are measured against Warm Ivory.">
        <div className="ag-ds__color-grid">
          {BRAND_COLORS.map((color) => (
            <Card key={color.hex} padding="sm" className="ag-ds__color-card">
              <ColorSwatch hex={color.hex} name={color.name} size="lg" className="ag-ds__color-swatch" />
              <p className="ag-ds__color-role">{color.role}</p>
            </Card>
          ))}
        </div>
      </Section>

      <Section id="ds-type" title="Typography" description="Cormorant Garamond for headings, Inter for body and interface text.">
        <Card padding="lg">
          <ul className="ag-ds__type-list">
            {TYPE_SCALE.map((item) => (
              <li key={item.token} className="ag-ds__type-row">
                <span className="ag-ds__type-meta">{item.size}px · {item.token}</span>
                <span
                  className={item.display ? "ag-display" : ""}
                  style={{ fontSize: `var(${item.token})` }}
                >
                  {item.sample}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </Section>

      <Section id="ds-spacing" title="Spacing and radius" description="4 px base unit. Radii 12, 20, 28 and pill.">
        <Card padding="lg">
          <div className="ag-ds__spacing">
            {SPACING.map((step) => (
              <div key={step} className="ag-ds__spacing-row">
                <span className="ag-ds__type-meta">--ag-space-{step}</span>
                <span className="ag-ds__spacing-bar" style={{ width: `var(--ag-space-${step})` }} />
              </div>
            ))}
          </div>
          <div className="ag-ds__radius">
            {["sm", "md", "lg", "pill"].map((radius) => (
              <span key={radius} className="ag-ds__radius-box" style={{ borderRadius: `var(--ag-radius-${radius})` }}>
                {radius}
              </span>
            ))}
          </div>
        </Card>
      </Section>

      <Section id="ds-buttons" title="Buttons" description="44 px minimum touch target. Focus ring appears on keyboard focus only.">
        <Card padding="lg">
          <div className="ag-ds__row">
            <Button>Primary</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="quiet">Quiet</Button>
            <Button variant="danger">Delete</Button>
          </div>
          <div className="ag-ds__row">
            <Button size="sm">Small</Button>
            <Button size="md" trailingIcon={<FiArrowRight />}>Medium</Button>
            <Button size="lg" leadingIcon={<FiPlus />}>Large</Button>
            <Button iconOnly aria-label="Save to favourites" variant="secondary" leadingIcon={<FiHeart />} />
          </div>
          <div className="ag-ds__row">
            <Button disabled>Disabled</Button>
            <Button loading={loading} onClick={handleLoadingDemo}>
              {loading ? "Saving…" : "Show loading state"}
            </Button>
          </div>
        </Card>
      </Section>

      <Section id="ds-forms" title="Form fields" description="Every field has a visible label; helper and error text are announced to screen readers.">
        <Card padding="lg">
          <div className="ag-ds__form-grid">
            <Input label="Analysis name" placeholder="e.g. Summer look" helperText="Shown on your dashboard." />
            <Input label="Email" type="email" required error="Enter a valid email address." defaultValue="sample@" />
            <Input label="Disabled field" disabled defaultValue="Read-only value" />
            <Input label="Message" multiline placeholder="Tell us what you need help with" />
          </div>
        </Card>
      </Section>

      <Section id="ds-chips" title="Chips" description="Static labels, or toggle buttons that expose aria-pressed.">
        <Card padding="lg">
          <div className="ag-ds__row" role="group" aria-label="Sample wardrobe filters">
            {FILTERS.map((filter) => (
              <Chip
                key={filter}
                selected={activeFilter === filter}
                onClick={() => setActiveFilter(filter)}
              >
                {filter}
              </Chip>
            ))}
          </div>
          <div className="ag-ds__row">
            <Chip>Autumn</Chip>
            <Chip>Warm undertone</Chip>
            <Chip>Sample tag</Chip>
          </div>
        </Card>
      </Section>

      <Section id="ds-cards" title="Cards and surfaces" description="White surface with a hairline border; blush, sage and butter for grouped content.">
        <div className="ag-ds__card-grid">
          <Card>
            <h3 className="ag-ds__card-title ag-display">Surface</h3>
            <p className="ag-ds__card-text">Default card for content panels.</p>
          </Card>
          <Card tone="muted">
            <h3 className="ag-ds__card-title ag-display">Blush</h3>
            <p className="ag-ds__card-text">Secondary surfaces and navigation groups.</p>
          </Card>
          <Card tone="calm">
            <h3 className="ag-ds__card-title ag-display">Sage</h3>
            <p className="ag-ds__card-text">Supporting information and confirmations.</p>
          </Card>
          <Card tone="highlight">
            <h3 className="ag-ds__card-title ag-display">Butter</h3>
            <p className="ag-ds__card-text">Reserved for colour-analysis highlights.</p>
          </Card>
        </div>
      </Section>

      <Section id="ds-swatches" title="Colour swatches" description="Sample palette — not your analysis. Name and hex are always shown as text.">
        <Card padding="lg">
          <div className="ag-ds__swatch-row">
            {SAMPLE_PALETTE.map((color) => (
              <ColorSwatch key={color.name} hex={color.hex} name={color.name} />
            ))}
          </div>
        </Card>
      </Section>

      <Section id="ds-dialog" title="Dialog" description="Focus moves inside and is trapped; Escape or the overlay closes it; focus returns to the button. Bottom sheet on mobile.">
        <Card padding="lg">
          <Button onClick={() => setDialogOpen(true)}>Open sample dialog</Button>
        </Card>
        <Dialog
          open={dialogOpen}
          onClose={() => setDialogOpen(false)}
          title="Save this analysis"
          description="Give it a name so you can find it later. (Sample dialog — nothing is saved.)"
          actions={
            <>
              <Button variant="secondary" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button onClick={handleSave}>Save</Button>
            </>
          }
        >
          <Input
            label="Analysis name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            error={nameError}
            placeholder="e.g. Summer look"
          />
        </Dialog>
      </Section>

      <Section id="ds-states" title="Loading, empty and error states">
        <div className="ag-ds__card-grid">
          <Card aria-busy="true">
            <span className="ag-visually-hidden">Loading sample content</span>
            <div className="ag-ds__skeleton-head">
              <Skeleton variant="circle" />
              <Skeleton variant="text" lines={2} />
            </div>
            <Skeleton height="140px" />
          </Card>
          <Card>
            <EmptyState
              icon={<FiInbox />}
              title="No saved analyses yet"
              description="Analyse a photo to see your colours and face shape here."
              action={<Button variant="secondary">Start an analysis</Button>}
            />
          </Card>
          <Card>
            <ErrorState
              title="We couldn't load your history"
              message="Check your connection and try again."
              onRetry={() => {}}
            />
          </Card>
        </div>
      </Section>
    </main>
  );
};

export default DesignSystem;
