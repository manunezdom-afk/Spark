/** Lo que se ve mientras llegan los datos de una pantalla. */
export default function Loading() {
  return (
    <div role="status" className="mx-auto w-full max-w-5xl animate-pulse px-4 py-6 md:p-12">
      <span className="sr-only">Cargando…</span>
      <div className="h-11 w-56 rounded-2xl bg-black/[0.06] md:h-14 md:w-80" />
      <div className="mt-8 h-52 rounded-[28px] bg-black/[0.05] md:h-60" />
      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="h-32 rounded-3xl bg-black/[0.04]" />
        ))}
      </div>
    </div>
  );
}
