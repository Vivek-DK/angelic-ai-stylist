import { Card } from "../ui";


// Shared frame for the Login and Signup pages.
// Desktop: editorial intro on the left, form card on the right.
// Mobile: single column with the form card first.
const AuthLayout = ({
  eyebrow,
  title,
  intro,
  highlights = [],
  children
}) => (

  // pb-32 keeps the last controls clear of the floating chat launcher.
  // min-h fills the viewport below the 65 px navbar (these routes have no
  // footer), so no unstyled body shows under short pages.
  <section className="box-border min-h-[calc(100dvh-65px)] bg-background px-4 pt-10 pb-32 font-body text-primary md:px-8 lg:pt-16">

    <div className="mx-auto grid max-w-[1100px] gap-10 lg:grid-cols-[1fr_minmax(0,460px)] lg:items-center lg:gap-16">

      {/* ---------- Form card (first on mobile) ---------- */}

      <Card padding="lg" className="min-w-0 lg:order-2">
        {children}
      </Card>


      {/* ---------- Editorial intro ---------- */}

      <div className="min-w-0 lg:order-1">

        <p className="m-0 text-xs font-semibold tracking-[0.2em] text-secondary uppercase">
          {eyebrow}
        </p>

        <h2 className="mt-3 mb-0 font-editorial text-4xl leading-tight font-medium text-primary md:text-5xl">
          {title}
        </h2>

        {intro && (
          <p className="mt-4 mb-0 max-w-[48ch] text-base leading-relaxed text-secondary">
            {intro}
          </p>
        )}

        {highlights.length > 0 && (

          <ul className="m-0 mt-8 flex list-none flex-col gap-4 p-0">

            {highlights.map((item) => (

              <li key={item.title} className="flex items-start gap-3">

                <span
                  aria-hidden="true"
                  className="mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-pill bg-surface-muted text-base"
                >
                  {item.icon}
                </span>

                <span>
                  <span className="block font-medium">{item.title}</span>
                  <span className="block text-sm text-secondary">{item.text}</span>
                </span>

              </li>
            ))}

          </ul>
        )}

      </div>

    </div>

  </section>
);

export default AuthLayout;
