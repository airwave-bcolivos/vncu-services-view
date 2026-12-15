import { api, sessionHeaders } from "@/lib/axios";

export type AdminReviewTarget = "TECHNICIAN" | "CLIENT";

export interface AdminReviewItem {
    id: string;
    jobOfferId: string;
    jobOfferTitle: string | null;
    authorName: string | null;
    targetName: string | null;
    rating: number;
    comment: string | null;
    createdAt: string | null;
}

export interface AdminReviewsPage {
    content: AdminReviewItem[];
    page: number;
    size: number;
    totalElements: number;
    totalPages: number;
    last: boolean;
}

export interface AdminReviewsSummary {
    target: AdminReviewTarget;
    averageRating: number | null;
    totalReviews: number;
    reviews: AdminReviewsPage;
}

export async function getAdminReviews(
    target: AdminReviewTarget,
    page: number,
    signal?: AbortSignal,
): Promise<AdminReviewsSummary> {
    const { data } = await api.get<AdminReviewsSummary>("/api/v1/admin/reviews", {
        headers: sessionHeaders(),
        params: { target, page, size: 10 },
        signal,
    });
    return data;
}
