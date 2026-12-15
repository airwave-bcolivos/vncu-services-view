"use client";

import { isAxiosError } from "axios";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Header from "@/components/header/header";
import { getUnattendedComplaints } from "@/services/complaint.service";

const dateFormat = new Intl.DateTimeFormat("es-PE", { dateStyle: "medium", timeStyle: "short" });
const buttonClass = "rounded-xl border border-gray-300 px-4 py-2 font-semibold hover:bg-gray-100 disabled:opacity-50 dark:border-gray-600 dark:hover:bg-gray-700";

type ComplaintsPage = Awaited<ReturnType<typeof getUnattendedComplaints>>;
type Result = { data: ComplaintsPage } | { error: string };

export default function AdminComplaintsPage() {
    const router = useRouter();
    const [request, setRequest] = useState({ page: 0 });
    const [result, setResult] = useState<Result>();

    function load(page: number) {
        setResult(undefined);
        setRequest({ page });
    }

    useEffect(() => {
        const controller = new AbortController();
        const token = localStorage.getItem("vncu_token");
        const role = localStorage.getItem("vncu_role");
        if (!token || role !== "ADMIN") {
            router.replace(token ? "/" : "/login");
            return;
        }

        function onSessionChange() {
            const currentToken = localStorage.getItem("vncu_token");
            const currentRole = localStorage.getItem("vncu_role");
            if (currentToken === token && currentRole === role) return;
            controller.abort();
            setResult(undefined);
            if (currentToken && currentRole === "ADMIN") {
                setRequest({ page: 0 });
            } else {
                router.replace(currentToken ? "/" : "/login");
            }
        }

        window.addEventListener("storage", onSessionChange);
        window.addEventListener("auth-change", onSessionChange);

        getUnattendedComplaints(request.page, controller.signal).then(data => {
            if (!controller.signal.aborted) setResult({ data });
        }).catch(error => {
            if (controller.signal.aborted) return;
            const status = isAxiosError(error) ? error.response?.status : undefined;
            if (status === 401) {
                ["vncu_token", "vncu_role", "vncu_user_id"].forEach(key => localStorage.removeItem(key));
                window.dispatchEvent(new Event("auth-change"));
            } else if (status === 403) {
                router.replace("/");
            } else {
                setResult({ error: "No se pudieron cargar los reclamos." });
            }
        });

        return () => {
            controller.abort();
            window.removeEventListener("storage", onSessionChange);
            window.removeEventListener("auth-change", onSessionChange);
        };
    }, [request, router]);

    return (
        <div className="min-h-screen bg-gray-50 text-gray-900 dark:bg-gray-900 dark:text-white">
            <Header />
            <main className="mx-auto max-w-5xl space-y-6 px-5 py-10">
                <h1 className="text-3xl font-bold">Reclamos sin atender</h1>
                {!result ? (
                    <p role="status">Cargando reclamos…</p>
                ) : "error" in result ? (
                    <div className="space-y-3">
                        <p role="alert">{result.error}</p>
                        <button className={buttonClass} onClick={() => load(request.page)}>Reintentar</button>
                    </div>
                ) : result.data.totalElements === 0 ? (
                    <p role="status">No hay reclamos sin atender.</p>
                ) : (
                    <div className="space-y-4">
                        <p className="text-sm text-gray-600 dark:text-gray-300" role="status">
                            {result.data.totalElements.toLocaleString("es-PE")} {result.data.totalElements === 1 ? "reclamo" : "reclamos"}
                        </p>
                        {result.data.content.length === 0 && <p>No hay reclamos en esta página.</p>}
                        <ul className="space-y-3">
                            {result.data.content.map(complaint => (
                                <li key={complaint.complaintId} className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-700 dark:bg-gray-800">
                                    <h2 className="break-words text-lg font-semibold">{complaint.title}</h2>
                                    <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-gray-600 dark:text-gray-300">
                                        <span>
                                            {complaint.userRole === "CLIENT" ? "Usuario" : "MO"}
                                            {complaint.userName && ` · ${complaint.userName}`}
                                        </span>
                                        {complaint.createdAt && (
                                            <time dateTime={complaint.createdAt}>
                                                {dateFormat.format(new Date(complaint.createdAt))}
                                            </time>
                                        )}
                                    </p>
                                    <p className="mt-3 whitespace-pre-wrap break-words">{complaint.description}</p>
                                </li>
                            ))}
                        </ul>
                        {(result.data.totalPages > 1 || result.data.page > 0) && (
                            <nav className="flex flex-wrap items-center justify-between gap-3" aria-label="Páginas de reclamos">
                                <button className={buttonClass} disabled={result.data.page === 0} onClick={() => load(result.data.page - 1)}>
                                    Anterior
                                </button>
                                {result.data.page < result.data.totalPages && (
                                    <span>Página {result.data.page + 1} de {result.data.totalPages}</span>
                                )}
                                <button className={buttonClass} disabled={result.data.last} onClick={() => load(result.data.page + 1)}>
                                    Siguiente
                                </button>
                            </nav>
                        )}
                    </div>
                )}
            </main>
        </div>
    );
}
