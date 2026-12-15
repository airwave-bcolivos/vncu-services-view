"use client";

import AdminDeletionList from "@/components/admin/admin-deletion-list";
import { deleteAdminUser, listAdminUsers } from "@/services/admin-users.service";

const dateFormat = new Intl.DateTimeFormat("es-PE", { dateStyle: "medium" });

export default function AdminUsersPage() {
    return (
        <AdminDeletionList
            list={listAdminUsers}
            remove={deleteAdminUser}
            itemName={user => user.name}
            deleteLabel={user => `Eliminar a ${user.name}`}
            details={user => (
                <>
                    {user.email !== user.name && <p className="break-words text-sm">{user.email}</p>}
                    <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
                        {user.role === "CLIENT" ? "Usuario" : "MO"} · {user.active ? "Activo" : "Inactivo"}
                        {user.createdAt && (
                            <> · <time dateTime={user.createdAt}>{dateFormat.format(new Date(user.createdAt))}</time></>
                        )}
                    </p>
                </>
            )}
            title="Administración de usuarios"
            loading="Cargando usuarios…"
            empty="No hay usuarios ni MOs registrados."
            listError="No se pudo cargar el listado de usuarios."
            singular="cuenta registrada"
            plural="cuentas registradas"
            pagesLabel="Páginas de usuarios"
            confirmTitle={user => `¿Estás seguro de que deseas borrar al usuario ${user.name}?`}
            confirmDescription={() => "La cuenta y sus datos asociados se eliminarán de forma definitiva."}
            deletedNotice={user => `Se eliminó la cuenta de ${user.name}.`}
            missingNotice="La cuenta ya había sido eliminada."
        />
    );
}
