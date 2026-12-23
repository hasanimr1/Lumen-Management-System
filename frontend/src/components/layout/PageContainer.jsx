export function PageContainer({ children }) {
  return (
    <main className="flex-1 px-4 sm:px-6 pb-6 pt-2">
      <div className="max-w-[1440px] mx-auto space-y-4">{children}</div>
    </main>
  );
}
