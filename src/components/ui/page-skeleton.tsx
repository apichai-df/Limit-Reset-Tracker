export function PageSkeleton() {
  return (
    <main className="mx-auto flex w-full max-w-5xl animate-pulse flex-col gap-6 px-4 py-8">
      <div className="flex items-center justify-between border-b border-neutral-200 pb-4 dark:border-neutral-800">
        <div className="space-y-2">
          <div className="h-7 w-48 rounded-lg bg-neutral-200 dark:bg-neutral-800" />
          <div className="h-4 w-32 rounded-lg bg-neutral-200 dark:bg-neutral-800" />
        </div>
        <div className="h-9 w-28 rounded-lg bg-neutral-200 dark:bg-neutral-800" />
      </div>
      <div className="h-40 w-full rounded-xl bg-neutral-200 dark:bg-neutral-800" />
    </main>
  );
}
