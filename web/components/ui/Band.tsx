/** A page band: a narrow explanatory column beside a wide evidence column. */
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
    <section id={id} aria-labelledby={id ? `${id}-title` : undefined} className="border-t border-rule py-14 sm:py-16">
      <div className="grid gap-8 lg:grid-cols-[4fr_8fr] lg:gap-16 [&>*]:min-w-0">
        <div>
          <h2
            id={id ? `${id}-title` : undefined}
            className="max-w-[16ch] font-serif text-[1.875rem] font-normal leading-[1.15] tracking-[-0.01em] text-bone"
          >
            {title}
          </h2>
          {note && <p className="mt-4 max-w-[40ch] leading-relaxed text-mist">{note}</p>}
        </div>
        <div>{children}</div>
      </div>
    </section>
  );
}
