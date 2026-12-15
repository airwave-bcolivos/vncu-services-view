export default function SpecialtyCatalogStatus({ loading, error, count, retry }: {
    loading: boolean;
    error: boolean;
    count: number;
    retry: () => void;
}) {
    if (loading) return <p role="status" className="mt-1 text-sm">Cargando oficios…</p>;
    if (error) return (
        <p role="alert" className="mt-1 text-sm">
            No se pudieron cargar los oficios.{" "}
            <button type="button" className="underline" onClick={retry}>Reintentar</button>
        </p>
    );
    return count === 0 ? <p role="status" className="mt-1 text-sm">No hay oficios activos.</p> : null;
}
