export default function CardapioLoading() {
  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-3 px-4 py-6" aria-busy="true">
      <p className="text-sm text-muted" role="status">
        Carregando o cardápio...
      </p>
      {[1, 2, 3, 4].map((item) => (
        <div key={item} className="h-28 animate-pulse rounded-card bg-surface" />
      ))}
    </main>
  );
}
