export function FilterBar({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end gap-3 px-4 pt-6 pb-4">
      {children}
    </div>
  );
}
