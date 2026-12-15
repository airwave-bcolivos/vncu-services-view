import { api, sessionHeaders } from "@/lib/axios";

export interface AdminUser {
    id: string;
    name: string;
    email: string;
    role: "CLIENT" | "TECHNICIAN";
    active: boolean;
    createdAt: string | null;
}

interface UserPage {
    content: AdminUser[];
    page: number;
    totalPages: number;
    totalElements: number;
    last: boolean;
}

const path = "/api/v1/admin/users";

export async function listAdminUsers(page: number, signal: AbortSignal) {
    const { data } = await api.get<UserPage>(path, {
        headers: sessionHeaders(),
        params: { page },
        signal,
    });
    return data;
}

export async function deleteAdminUser(id: string) {
    await api.delete(`${path}/${id}`, { headers: sessionHeaders() });
}
