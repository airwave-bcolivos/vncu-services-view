"use client";

import { isAxiosError } from "axios";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Header from "@/components/header/header";

const buttonClass = "rounded-xl border border-gray-300 px-4 py-2 font-semibold hover:bg-gray-100 disabled:opacity-50 dark:border-gray-600 dark:hover:bg-gray-700";
interface Page<T> {
    content: T[];
    page: number;
    totalPages: number;
    totalElements: number;
    last: boolean;
}

interface DeletionListProps<T> {
    list: (page: number, signal: AbortSignal) => Promise<Page<T>>;
    remove: (id: string) => Promise<void>;
    itemName: (item: T) => string;
    deleteLabel: (item: T) => string;
    details: (item: T) => ReactNode;
    title: string;
    loading: string;
    empty: string;
    listError: string;
    singular: string;
    plural: string;
    pagesLabel: string;
    confirmTitle: (item: T) => string;
    confirmDescription: (item: T) => ReactNode;
    deletedNotice: (item: T) => string;
    missingNotice: string;
}

function requestStatus(error: unknown) {
    return isAxiosError(error) ? error.response?.status : undefined;
}

function clearSession() {
    ["vncu_token", "vncu_role", "vncu_user_id"].forEach(key => localStorage.removeItem(key));
    window.dispatchEvent(new Event("auth-change"));
}

function DeleteDialog({ title, description, busy, error, onClose, onConfirm }: {
    title: string;
    description: ReactNode;
    busy: boolean;
    error: string;
    onClose: () => void;
    onConfirm: () => void;
}) {
    const dialog = useRef<HTMLDialogElement>(null);
    const cancel = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        const element = dialog.current;
        element?.showModal();
        cancel.current?.focus();
        return () => element?.close();
    }, []);

    return (
        <dialog
            ref={dialog}
            aria-labelledby="delete-item-title"
            aria-describedby="delete-item-description"
            onCancel={event => {
                event.preventDefault();
                if (!busy) onClose();
            }}
            className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl bg-white p-6 text-gray-900 shadow-xl backdrop:bg-black/50 dark:bg-gray-800 dark:text-white"
        >
            <h2 id="delete-item-title" className="break-words text-xl font-bold">{title}</h2>
            <p id="delete-item-description" className="mt-3 break-words text-gray-600 dark:text-gray-300">
                {description}
            </p>
            {error && <p role="alert" className="mt-3 text-red-700 dark:text-red-300">{error}</p>}
            <div className="mt-6 flex flex-wrap justify-end gap-3">
                <button ref={cancel} className={buttonClass} disabled={busy} onClick={onClose}>Cancelar</button>
                <button
                    className="rounded-xl bg-red-700 px-4 py-2 font-semibold text-white hover:bg-red-800 disabled:opacity-50"
                    disabled={busy}
                    onClick={onConfirm}
                >
                    {busy ? "Eliminando…" : "Aceptar"}
                </button>
            </div>
        </dialog>
    );
}

export default function AdminDeletionList<T extends { id: string }>({
    list, remove, itemName, deleteLabel, details, title, loading, empty, listError, singular, plural, pagesLabel,
    confirmTitle, confirmDescription, deletedNotice, missingNotice,
}: DeletionListProps<T>) {
    const router = useRouter();
    const [request, setRequest] = useState({ page: 0 });
    const [result, setResult] = useState<{ data: Page<T> } | { error: string }>();
    const [selected, setSelected] = useState<T>();
    const [busy, setBusy] = useState(false);
    const [deleteError, setDeleteError] = useState("");
    const [notice, setNotice] = useState("");

    function load(page: number) {
        setResult(undefined);
        setRequest({ page });
    }

    useEffect(() => {
        const controller = new AbortController();
        const token = localStorage.getItem("vncu_token");
        if (!token || localStorage.getItem("vncu_role") !== "ADMIN") {
            router.replace(token ? "/" : "/login");
            return;
        }

        function onSessionChange() {
            const currentToken = localStorage.getItem("vncu_token");
            const currentRole = localStorage.getItem("vncu_role");
            if (currentToken === token && currentRole === "ADMIN") return;
            controller.abort();
            setResult(undefined);
            setSelected(undefined);
            setNotice("");
            if (currentToken && currentRole === "ADMIN") {
                setRequest({ page: 0 });
            } else {
                router.replace(currentToken ? "/" : "/login");
            }
        }

        window.addEventListener("storage", onSessionChange);
        window.addEventListener("auth-change", onSessionChange);
        list(request.page, controller.signal).then(data => {
            if (controller.signal.aborted) return;
            if (data.content.length === 0 && request.page > 0) {
                setRequest({ page: Math.max(data.totalPages - 1, 0) });
                return;
            }
            setResult({ data });
        }).catch(error => {
            if (controller.signal.aborted) return;
            const status = requestStatus(error);
            if (status === 401) {
                clearSession();
            } else if (status === 403) {
                router.replace("/");
            } else {
                setResult({ error: listError });
            }
        });
        return () => {
            controller.abort();
            window.removeEventListener("storage", onSessionChange);
            window.removeEventListener("auth-change", onSessionChange);
        };
    }, [list, listError, request, router]);

    async function confirmDelete() {
        if (!selected || busy) return;
        const token = localStorage.getItem("vncu_token");
        if (!token || localStorage.getItem("vncu_role") !== "ADMIN") {
            router.replace(token ? "/" : "/login");
            return;
        }
        setBusy(true);
        setDeleteError("");
        setNotice("");
        try {
            await remove(selected.id);
            if (localStorage.getItem("vncu_token") !== token) return;
            setSelected(undefined);
            setNotice(deletedNotice(selected));
            load(request.page);
        } catch (error) {
            if (localStorage.getItem("vncu_token") !== token) return;
            const status = requestStatus(error);
            if (status === 401) {
                clearSession();
            } else if (status === 404) {
                setSelected(undefined);
                setNotice(missingNotice);
                load(request.page);
            } else {
                setDeleteError(status === 403 ? "No tienes permiso para realizar esta acción."
                    : "No se pudo completar el borrado. Intenta de nuevo.");
            }
        } finally {
            setBusy(false);
        }
    }

    return (
        <div className="min-h-screen bg-gray-50 text-gray-900 dark:bg-gray-900 dark:text-white">
            <Header />
            <main className="mx-auto max-w-5xl space-y-6 px-5 py-10">
                <h1 className="text-3xl font-bold">{title}</h1>
                {notice && <p role="status">{notice}</p>}
                {!result ? (
                    <p role="status">{loading}</p>
                ) : "error" in result ? (
                    <div className="space-y-3">
                        <p role="alert">{result.error}</p>
                        <button className={buttonClass} onClick={() => load(request.page)}>Reintentar</button>
                    </div>
                ) : result.data.totalElements === 0 ? (
                    <p role="status">{empty}</p>
                ) : (
                    <div className="space-y-4">
                        <p className="text-sm text-gray-600 dark:text-gray-300">
                            {result.data.totalElements.toLocaleString("es-PE")} {result.data.totalElements === 1 ? singular : plural}
                        </p>
                        <ul className="divide-y divide-gray-200 rounded-2xl border border-gray-200 bg-white dark:divide-gray-700 dark:border-gray-700 dark:bg-gray-800">
                            {result.data.content.map(item => (
                                <li key={item.id} className="flex items-start justify-between gap-3 p-4 sm:p-5">
                                    <div className="min-w-0">
                                        <h2 className="break-words font-semibold">{itemName(item)}</h2>
                                        {details(item)}
                                    </div>
                                    <button
                                        className={`${buttonClass} shrink-0 text-red-700 dark:text-red-300`}
                                        aria-label={deleteLabel(item)}
                                        onClick={() => {
                                            setSelected(item);
                                            setDeleteError("");
                                        }}
                                    >
                                        Eliminar
                                    </button>
                                </li>
                            ))}
                        </ul>
                        {result.data.totalPages > 1 && (
                            <nav className="flex flex-wrap items-center justify-between gap-3" aria-label={pagesLabel}>
                                <button className={buttonClass} disabled={result.data.page === 0} onClick={() => load(result.data.page - 1)}>
                                    Anterior
                                </button>
                                <span>Página {result.data.page + 1} de {result.data.totalPages}</span>
                                <button className={buttonClass} disabled={result.data.last} onClick={() => load(result.data.page + 1)}>
                                    Siguiente
                                </button>
                            </nav>
                        )}
                    </div>
                )}
                {selected && <DeleteDialog
                    title={confirmTitle(selected)}
                    description={confirmDescription(selected)}
                    busy={busy}
                    error={deleteError}
                    onClose={() => setSelected(undefined)}
                    onConfirm={confirmDelete}
                />}
            </main>
        </div>
    );
}
