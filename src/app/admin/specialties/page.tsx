"use client";

import { isAxiosError } from "axios";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Header from "@/components/header/header";
import {
    createSpecialty, deleteOrDeactivateSpecialty, listAdminSpecialties, updateSpecialty, type AdminSpecialty,
} from "@/services/specialty.service";

const buttonClass = "rounded-xl border border-gray-300 px-4 py-2 font-semibold hover:bg-gray-100 disabled:opacity-50 dark:border-gray-600 dark:hover:bg-gray-700";
const primaryClass = "rounded-xl bg-blue-700 px-4 py-2 font-semibold text-white hover:bg-blue-800 disabled:opacity-50";

type Operation = { type: "create" } | { type: "edit" | "delete"; item: AdminSpecialty };

function normalizeName(value: string) {
    return value.normalize("NFC").trim().replace(/\s+/g, " ");
}

function redirectFor(role: string | null, token: string | null) {
    if (!token) return "/login";
    if (role === "CLIENT") return "/dashboard/client";
    if (role === "TECHNICIAN") return "/dashboard/technician";
    return "/";
}

export default function AdminSpecialtiesPage() {
    const router = useRouter();
    const [items, setItems] = useState<AdminSpecialty[]>();
    const [loadError, setLoadError] = useState(false);
    const [refresh, setRefresh] = useState(0);
    const [operation, setOperation] = useState<Operation>();
    const [name, setName] = useState("");
    const [reactivate, setReactivate] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    const dialog = useRef<HTMLDialogElement>(null);

    const onAccessError = useCallback((status?: number) => {
        if (status === 401) {
            ["vncu_token", "vncu_role", "vncu_user_id"].forEach(key => localStorage.removeItem(key));
            window.dispatchEvent(new Event("auth-change"));
            return true;
        }
        if (status === 403) {
            const role = localStorage.getItem("vncu_role");
            const token = localStorage.getItem("vncu_token");
            router.replace(redirectFor(role, token));
            return true;
        }
        return false;
    }, [router]);

    useEffect(() => {
        const controller = new AbortController();
        const token = localStorage.getItem("vncu_token");
        const role = localStorage.getItem("vncu_role");
        if (!token || role !== "ADMIN") {
            router.replace(redirectFor(role, token));
            return;
        }
        function onSessionChange() {
            const currentToken = localStorage.getItem("vncu_token");
            const currentRole = localStorage.getItem("vncu_role");
            if (currentToken === token && currentRole === "ADMIN") return;
            controller.abort();
            setItems(undefined);
            setOperation(undefined);
            setNotice("");
            if (currentToken && currentRole === "ADMIN") {
                setRefresh(value => value + 1);
            } else {
                router.replace(redirectFor(currentRole, currentToken));
            }
        }
        window.addEventListener("auth-change", onSessionChange);
        window.addEventListener("storage", onSessionChange);
        listAdminSpecialties(controller.signal).then(rows => {
            if (!controller.signal.aborted) setItems(rows);
        }).catch(cause => {
            if (controller.signal.aborted) return;
            const status = isAxiosError(cause) ? cause.response?.status : undefined;
            if (!onAccessError(status)) setLoadError(true);
        });
        return () => {
            controller.abort();
            window.removeEventListener("auth-change", onSessionChange);
            window.removeEventListener("storage", onSessionChange);
        };
    }, [refresh, onAccessError, router]);

    useEffect(() => {
        if (!operation) return;
        const element = dialog.current;
        element?.showModal();
        return () => element?.close();
    }, [operation]);

    function open(next: Operation) {
        setName(next.type === "create" ? "" : next.item.name);
        setReactivate(false);
        setError("");
        setOperation(next);
    }

    function reload() {
        setLoadError(false);
        setRefresh(value => value + 1);
    }

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!operation || busy) return;
        const token = localStorage.getItem("vncu_token");
        const role = localStorage.getItem("vncu_role");
        if (!token || role !== "ADMIN") {
            router.replace(redirectFor(role, token));
            return;
        }
        const cleanName = normalizeName(name);
        if (operation.type !== "delete") {
            const currentId = operation.type === "edit" ? operation.item.id : undefined;
            if (!cleanName || cleanName.length > 100) {
                setError("Ingresa un nombre de hasta 100 caracteres.");
                return;
            }
            const key = cleanName.toLowerCase();
            if (items?.some(item => item.id !== currentId &&
                (normalizeName(item.name).toLowerCase() === key || item.code.toLowerCase() === key))) {
                setError("Ya existe un oficio con ese nombre o código.");
                return;
            }
        }
        setBusy(true);
        setError("");
        setNotice("");
        try {
            let message;
            switch (operation.type) {
                case "create":
                    await createSpecialty(cleanName);
                    message = `Se creó el oficio «${cleanName}».`;
                    break;
                case "edit":
                    await updateSpecialty(operation.item.id, cleanName, reactivate ? true : undefined);
                    message = reactivate ? `Se reactivó el oficio «${cleanName}».` : `Se actualizó el oficio «${cleanName}».`;
                    break;
                case "delete": {
                    const action = await deleteOrDeactivateSpecialty(operation.item.id);
                    message = action === "DEACTIVATED"
                        ? `Se desactivó «${operation.item.name}» porque tiene registros asociados.`
                        : `Se eliminó el oficio «${operation.item.name}».`;
                    break;
                }
            }
            if (localStorage.getItem("vncu_token") !== token) return;
            setOperation(undefined);
            setNotice(message);
            reload();
        } catch (cause) {
            if (localStorage.getItem("vncu_token") !== token) return;
            const status = isAxiosError(cause) ? cause.response?.status : undefined;
            if (onAccessError(status)) return;
            if (status === 404) {
                setOperation(undefined);
                setNotice("El oficio ya no existe.");
                reload();
            } else if (status === 409) {
                setError("Ya existe un oficio con ese nombre o código.");
            } else if (status === 400) {
                setError("Revisa el nombre del oficio.");
            } else {
                setError("No se pudo guardar el cambio. Intenta de nuevo.");
            }
        } finally {
            setBusy(false);
        }
    }

    return (
        <div className="min-h-screen bg-gray-50 text-gray-900 dark:bg-gray-900 dark:text-white">
            <Header />
            <main className="mx-auto max-w-5xl space-y-6 px-5 py-10">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <h1 className="text-3xl font-bold">Gestión de oficios</h1>
                    {items && <button type="button" className={primaryClass} onClick={() => open({ type: "create" })}>Nuevo oficio</button>}
                </div>
                {notice && <p role="status">{notice}</p>}
                {loadError ? (
                    <div className="space-y-3">
                        <p role="alert">No se pudo cargar el catálogo de oficios.</p>
                        <button type="button" className={buttonClass} onClick={reload}>Reintentar</button>
                    </div>
                ) : !items ? <p role="status">Cargando oficios…</p>
                    : items.length === 0 ? <p>No hay oficios registrados.</p> : (
                        <ul className="divide-y divide-gray-200 rounded-2xl border border-gray-200 bg-white dark:divide-gray-700 dark:border-gray-700 dark:bg-gray-800">
                            {items.map(item => (
                                <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                                    <div className="min-w-0">
                                        <h2 className="break-words font-semibold">{item.name}</h2>
                                        <p className="text-sm text-gray-600 dark:text-gray-300">{item.active ? "Activo" : "Inactivo"}</p>
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                        <button type="button" className={buttonClass} onClick={() => open({ type: "edit", item })}
                                            aria-label={`Editar ${item.name}`}>Editar</button>
                                        <button type="button" className={`${buttonClass} text-red-700 dark:text-red-300`}
                                            aria-label={`Eliminar o desactivar ${item.name}`}
                                            onClick={() => open({ type: "delete", item })}>Eliminar / desactivar</button>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}
            </main>
            {operation && (
                <dialog ref={dialog} aria-labelledby="specialty-operation-title"
                    className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl bg-white p-6 text-gray-900 shadow-xl backdrop:bg-black/50 dark:bg-gray-800 dark:text-white"
                    onCancel={event => {
                        event.preventDefault();
                        if (!busy) setOperation(undefined);
                    }}>
                    <form className="space-y-4" onSubmit={submit}>
                        <h2 id="specialty-operation-title" className="text-xl font-bold">
                            {operation.type === "create" ? "Nuevo oficio"
                                : operation.type === "edit" ? "Editar oficio" : "¿Eliminar o desactivar este oficio?"}
                        </h2>
                        {operation.type === "delete" ? (
                            <p><strong>{operation.item.name}</strong> se eliminará si no tiene registros asociados.
                                Si tiene técnicos o publicaciones, quedará inactivo.</p>
                        ) : (
                            <label className="block text-sm font-semibold">
                                Nombre del oficio
                                <input value={name} required maxLength={100} disabled={busy}
                                    className="mt-1 block w-full rounded-xl border border-gray-300 bg-transparent p-3 dark:border-gray-600"
                                    onChange={event => setName(event.target.value)} />
                            </label>
                        )}
                        {operation.type === "edit" && !operation.item.active && (
                            <label className="flex items-center gap-2 text-sm">
                                <input type="checkbox" checked={reactivate} disabled={busy}
                                    onChange={event => setReactivate(event.target.checked)} />
                                Reactivar oficio
                            </label>
                        )}
                        {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
                        <div className="flex flex-wrap justify-end gap-2">
                            <button type="button" className={buttonClass} disabled={busy} onClick={() => setOperation(undefined)}>Cancelar</button>
                            <button type="submit" className={operation.type === "delete"
                                ? "rounded-xl bg-red-700 px-4 py-2 font-semibold text-white disabled:opacity-50"
                                : primaryClass} disabled={busy}>
                                {busy ? "Guardando…" : operation.type === "delete" ? "Confirmar" : "Guardar"}
                            </button>
                        </div>
                    </form>
                </dialog>
            )}
        </div>
    );
}
