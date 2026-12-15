"use client";

import AdminDeletionList from "@/components/admin/admin-deletion-list";
import { deleteAdminJob, listAdminJobs } from "@/services/admin-jobs.service";

const dateFormat = new Intl.DateTimeFormat("es-PE", { dateStyle: "medium" });
const statuses: Record<string, string> = {
    OPEN: "Abierta",
    IN_PROGRESS: "En progreso",
    COMPLETED: "Completada",
    CANCELED: "Cancelada",
};

export default function AdminJobsPage() {
    return (
        <AdminDeletionList
            list={listAdminJobs}
            remove={deleteAdminJob}
            itemName={job => job.title}
            deleteLabel={job => `Eliminar publicación ${job.title}`}
            details={job => (
                <p className="mt-1 break-words text-sm text-gray-600 dark:text-gray-300">
                    {job.clientName ?? "Cliente sin nombre registrado"} · {statuses[job.status] ?? job.status}
                    {job.createdAt && (
                        <> · <time dateTime={job.createdAt}>{dateFormat.format(new Date(job.createdAt))}</time></>
                    )}
                </p>
            )}
            title="Administración de publicaciones"
            loading="Cargando publicaciones…"
            empty="No hay publicaciones registradas."
            listError="No se pudo cargar el listado de publicaciones."
            singular="publicación registrada"
            plural="publicaciones registradas"
            pagesLabel="Páginas de publicaciones"
            confirmTitle={() => "¿Estás seguro de que deseas borrar la publicación?"}
            confirmDescription={job => (
                <>Se eliminarán de forma definitiva <strong>{job.title}</strong> y sus propuestas y reseñas asociadas.</>
            )}
            deletedNotice={job => `Se eliminó la publicación «${job.title}».`}
            missingNotice="La publicación ya había sido eliminada."
        />
    );
}
