export function InsightSection({
  title,
  children,
}: {
  title: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2 not-first:border-t not-first:border-border not-first:pt-5">
      <p className="text-xs font-medium tracking-wide text-secondary uppercase">{title}</p>
      {children}
    </section>
  );
}
