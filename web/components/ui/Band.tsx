import { SectionRail } from "./Motion";
import { Reveal } from "./Reveal";

/**
 * A page band: a narrow explanatory column beside a wide evidence column.
 * The title column sticks while you read the evidence, so the claim stays
 * on screen next to the numbers that support it.
 */
export function Band({
  id,
  title,
  note,
  children,
}: {
  id?: string;
  title: string;
  note?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={id ? `${id}-title` : undefined}
      className="relative py-16 sm:py-20 lg:py-24"
    >
      <Reveal variant="rule" className="band-rule absolute inset-x-0 top-0">{null}</Reveal>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-16">
        <div className="relative self-start lg:sticky lg:top-24">
          {id && <SectionRail targetId={id} />}
          <Reveal as="h2" variant="mask" className="block">
            <span
              id={id ? `${id}-title` : undefined}
              className="block max-w-[17ch] font-serif text-[2rem] font-normal leading-[1.12] tracking-[-0.012em] text-bone sm:text-[2.25rem]"
            >
              {title}
            </span>
          </Reveal>
          {note && (
            <Reveal as="p" delay={90} className="mt-5 max-w-[42ch] leading-relaxed text-mist">
              {note}
            </Reveal>
          )}
        </div>

        <Reveal delay={60} className="min-w-0">
          {children}
        </Reveal>
      </div>
    </section>
  );
}
