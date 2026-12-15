"use client";

import { isAxiosError } from "axios";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Header from "@/components/header/header";
import {
    AdminReviewsSummary,
    AdminReviewTarget,
    getAdminReviews,
} from "@/services/admin-reviews.service";

const dateFormat = new Intl.DateTimeFormat("es-PE", { dateStyle: "medium", timeStyle: "short" });
const buttonClass =
    "rounded-xl border border-gray-300 px-4 py-2 font-semibold hover:bg-gray-100 disabled:opacity-50 dark:border-gray-600 dark:hover:bg-gray-700";

type Result = { data: AdminReviewsSummary } | { error: string };

function redirectPathForRole(role: string | null, hasToken: boolean): string {
    if (!hasToken) return "/login";
    if (role === "CLIENT") return "/dashboard/client";
    if (role === "TECHNICIAN") return "/dashboard/technician";
    return "/login";
}

function StarRating({ rating }: { rating: number }) {
    const safeRating = Math.max(0, Math.min(5, Math.round(rating)));
    return (
        <span className="inline-flex items-center gap-0.5" aria-label={`${rating} de 5 estrellas`}>
            {[1, 2, 3, 4, 5].map((star) => (
                <svg
                    key={star}
                    viewBox="0 0 20 20"
                    fill="currentColor"
                    className={`h-4 w-4 ${
                        star <= safeRating
                            ? "text-amber-400"
                            : "text-gray-300 dark:text-gray-600"
                    }`}
                    aria-hidden="true"
                >
                    <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.286 3.967a1 1 0 0 0 .95.69h4.172c.969 0 1.371 1.24.588 1.81l-3.376 2.453a1 1 0 0 0-.364 1.118l1.287 3.966c.3.922-.755 1.688-1.539 1.118l-3.376-2.453a1 1 0 0 0-1.175 0l-3.376 2.453c-.784.57-1.838-.196-1.539-1.118l1.287-3.966a1 1 0 0 0-.364-1.118L2.05 9.394c-.783-.57-.38-1.81.588-1.81h4.172a1 1 0 0 0 .95-.69l1.289-3.967Z" />
                </svg>
            ))}
        </span>
    );
}

export default function AdminReviewsPage() {
    const router = useRouter();
    const [request, setRequest] = useState<{ target: AdminReviewTarget; page: number }>({
        target: "TECHNICIAN",
        page: 0,
    });
    const [result, setResult] = useState<Result>();
    const [authorized, setAuthorized] = useState(false);

    function changeFilter(target: AdminReviewTarget, page = 0) {
        setResult(undefined);
        setRequest({ target, page });
    }

    useEffect(() => {
        const controller = new AbortController();
        const token = localStorage.getItem("vncu_token");
        const role = localStorage.getItem("vncu_role");
        if (!token || role !== "ADMIN") {
            setAuthorized(false);
            router.replace(redirectPathForRole(role, Boolean(token)));
            return;
        }
        setAuthorized(true);

        function onSessionChange() {
            const currentToken = localStorage.getItem("vncu_token");
            const currentRole = localStorage.getItem("vncu_role");
            if (currentToken === token && currentRole === role) return;
            controller.abort();
            setResult(undefined);
            if (currentToken && currentRole === "ADMIN") {
                setAuthorized(true);
                setRequest((prev) => ({ target: prev.target, page: 0 }));
            } else {
                setAuthorized(false);
                router.replace(redirectPathForRole(currentRole, Boolean(currentToken)));
            }
        }

        window.addEventListener("storage", onSessionChange);
        window.addEventListener("auth-change", onSessionChange);

        getAdminReviews(request.target, request.page, controller.signal)
            .then((data) => {
                if (!controller.signal.aborted) setResult({ data });
            })
            .catch((error) => {
                if (controller.signal.aborted) return;
                const status = isAxiosError(error) ? error.response?.status : undefined;
                if (status === 401) {
                    ["vncu_token", "vncu_role", "vncu_user_id"].forEach((key) =>
                        localStorage.removeItem(key),
                    );
                    window.dispatchEvent(new Event("auth-change"));
                    router.replace("/login");
                } else if (status === 403) {
                    router.replace(redirectPathForRole(localStorage.getItem("vncu_role"), true));
                } else {
                    setResult({ error: "No se pudieron cargar las opiniones." });
                }
            });

        return () => {
            controller.abort();
            window.removeEventListener("storage", onSessionChange);
            window.removeEventListener("auth-change", onSessionChange);
        };
    }, [request, router]);

    if (!authorized) {
        return null;
    }

    const isTechnicianTab = request.target === "TECHNICIAN";
    const authorLabel = isTechnicianTab ? "Cliente autor" : "Maestro autor";
    const targetLabel = isTechnicianTab ? "Maestro evaluado" : "Cliente evaluado";

    return (
        <div className="min-h-screen bg-gray-50 text-gray-900 dark:bg-gray-900 dark:text-white">
            <Header />
            <main className="mx-auto max-w-5xl space-y-6 px-5 py-10">
                <div className="space-y-2">
                    <h1 className="text-3xl font-bold">Opiniones y calificaciones</h1>
                    <p className="text-sm text-gray-600 dark:text-gray-300">
                        Supervisa la calidad de los servicios y la reputación de maestros de obra y clientes.
                    </p>
                </div>

                <div
                    role="tablist"
                    aria-label="Categoría de opiniones"
                    className="inline-flex flex-wrap gap-2 rounded-2xl border border-gray-200 bg-white p-1.5 dark:border-gray-700 dark:bg-gray-800"
                >
                    <button
                        type="button"
                        role="tab"
                        aria-selected={isTechnicianTab}
                        onClick={() => changeFilter("TECHNICIAN", 0)}
                        className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                            isTechnicianTab
                                ? "bg-blue-600 text-white shadow-sm"
                                : "text-gray-700 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-gray-700"
                        }`}
                    >
                        Sobre Maestros de Obra
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={!isTechnicianTab}
                        onClick={() => changeFilter("CLIENT", 0)}
                        className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                            !isTechnicianTab
                                ? "bg-blue-600 text-white shadow-sm"
                                : "text-gray-700 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-gray-700"
                        }`}
                    >
                        Sobre Clientes
                    </button>
                </div>

                {!result ? (
                    <p role="status">Cargando opiniones…</p>
                ) : "error" in result ? (
                    <div className="space-y-3">
                        <p role="alert">{result.error}</p>
                        <button
                            type="button"
                            className={buttonClass}
                            onClick={() => changeFilter(request.target, request.page)}
                        >
                            Reintentar
                        </button>
                    </div>
                ) : result.data.totalReviews === 0 ? (
                    <div
                        role="status"
                        className="rounded-2xl border border-gray-200 bg-white p-8 text-center text-gray-600 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300"
                    >
                        Aún no hay opiniones disponibles para esta categoría.
                    </div>
                ) : (
                    <div className="space-y-5">
                        <section
                            aria-label="Resumen de calificaciones"
                            className="grid grid-cols-1 gap-4 sm:grid-cols-2"
                        >
                            <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-700 dark:bg-gray-800">
                                <p className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                                    Puntaje promedio general
                                </p>
                                <div className="mt-2 flex items-center gap-3">
                                    <span className="text-3xl font-extrabold text-gray-900 dark:text-white">
                                        {result.data.averageRating !== null
                                            ? result.data.averageRating.toFixed(2)
                                            : "0.00"}
                                    </span>
                                    <StarRating rating={result.data.averageRating ?? 0} />
                                </div>
                            </div>

                            <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-700 dark:bg-gray-800">
                                <p className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                                    Total de reseñas acumuladas
                                </p>
                                <p className="mt-2 text-3xl font-extrabold text-gray-900 dark:text-white">
                                    {result.data.totalReviews.toLocaleString("es-PE")}
                                </p>
                            </div>
                        </section>

                        <ul className="space-y-3">
                            {result.data.reviews.content.map((review) => (
                                <li
                                    key={review.id}
                                    className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-700 dark:bg-gray-800"
                                >
                                    <div className="flex flex-wrap items-start justify-between gap-3">
                                        <div>
                                            <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                                                Publicación: {review.jobOfferTitle ?? "Sin título"}
                                            </p>
                                            <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-700 dark:text-gray-200">
                                                <span>
                                                    <strong>{authorLabel}:</strong>{" "}
                                                    {review.authorName ?? "No disponible"}
                                                </span>
                                                <span>
                                                    <strong>{targetLabel}:</strong>{" "}
                                                    {review.targetName ?? "No disponible"}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="flex flex-col items-end gap-1">
                                            <div className="flex items-center gap-2">
                                                <StarRating rating={review.rating} />
                                                <span className="text-sm font-bold text-gray-900 dark:text-white">
                                                    {review.rating}/5
                                                </span>
                                            </div>
                                            {review.createdAt && (
                                                <time
                                                    dateTime={review.createdAt}
                                                    className="text-xs text-gray-500 dark:text-gray-400"
                                                >
                                                    {dateFormat.format(new Date(review.createdAt))}
                                                </time>
                                            )}
                                        </div>
                                    </div>

                                    <p className="mt-3 whitespace-pre-wrap break-words text-sm text-gray-700 dark:text-gray-300">
                                        {review.comment && review.comment.trim().length > 0
                                            ? review.comment
                                            : "Sin comentario."}
                                    </p>
                                </li>
                            ))}
                        </ul>

                        {(result.data.reviews.totalPages > 1 || result.data.reviews.page > 0) && (
                            <nav
                                className="flex flex-wrap items-center justify-between gap-3"
                                aria-label="Páginas de opiniones"
                            >
                                <button
                                    type="button"
                                    className={buttonClass}
                                    disabled={result.data.reviews.page === 0}
                                    onClick={() =>
                                        changeFilter(request.target, result.data.reviews.page - 1)
                                    }
                                >
                                    Anterior
                                </button>
                                {result.data.reviews.page < result.data.reviews.totalPages && (
                                    <span>
                                        Página {result.data.reviews.page + 1} de{" "}
                                        {result.data.reviews.totalPages}
                                    </span>
                                )}
                                <button
                                    type="button"
                                    className={buttonClass}
                                    disabled={result.data.reviews.last}
                                    onClick={() =>
                                        changeFilter(request.target, result.data.reviews.page + 1)
                                    }
                                >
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
