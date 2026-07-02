import Link from "next/link";

export default function UnauthorizedPage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <section className="w-full max-w-lg rounded-panel border border-line bg-panel/86 p-6 shadow-soft">
        <p className="text-sm font-semibold uppercase text-danger">
          Acceso no autorizado
        </p>
        <h1 className="mt-2 text-2xl font-semibold text-ink">
          Tu usuario no tiene acceso a esta interfaz.
        </h1>
        <p className="mt-3 text-sm leading-6 text-muted">
          Si el rol del evento ha cambiado, cierra sesión y vuelve a entrar.
        </p>
        <Link
          className="mt-6 inline-flex h-11 items-center rounded-panel border border-line bg-panel/86 px-4 text-sm font-medium text-ink shadow-soft"
          href="/"
        >
          Ir al inicio
        </Link>
      </section>
    </main>
  );
}
