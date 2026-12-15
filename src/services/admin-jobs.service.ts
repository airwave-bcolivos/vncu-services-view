import { api, sessionHeaders } from "@/lib/axios";

interface AdminJob {
    id: string;
    title: string;
    clientName: string | null;
    status: string;
    createdAt: string | null;
}

interface AdminJobsPage {
    content: AdminJob[];
    page: number;
    totalPages: number;
    totalElements: number;
    last: boolean;
}

const path = "/api/v1/admin/jobs";

export async function listAdminJobs(page: number, signal: AbortSignal) {
    const { data } = await api.get<AdminJobsPage>(path, {
        headers: sessionHeaders(),
        params: { page },
        signal,
    });
    return data;
}

export async function deleteAdminJob(id: string) {
    await api.delete(`${path}/${id}`, { headers: sessionHeaders() });
}
