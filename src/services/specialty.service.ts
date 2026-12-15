import { api, sessionHeaders } from "@/lib/axios";

export interface ActiveSpecialty {
    id: string;
    code: string;
    name: string;
}

export interface AdminSpecialty extends ActiveSpecialty {
    active: boolean;
}

const adminPath = "/api/v1/admin/specialties";

export async function getActiveSpecialties(signal?: AbortSignal) {
    const { data } = await api.get<ActiveSpecialty[]>("/api/v1/specialties", { signal });
    return data;
}

export async function listAdminSpecialties(signal?: AbortSignal) {
    const { data } = await api.get<AdminSpecialty[]>(adminPath, { headers: sessionHeaders(), signal });
    return data;
}

export async function createSpecialty(name: string) {
    await api.post(adminPath, { name }, { headers: sessionHeaders() });
}

export async function updateSpecialty(id: string, name: string, active?: boolean) {
    await api.put(`${adminPath}/${id}`, { name, active }, { headers: sessionHeaders() });
}

export async function deleteOrDeactivateSpecialty(id: string) {
    const { data } = await api.delete<{ action: "DELETED" | "DEACTIVATED" }>(
        `${adminPath}/${id}`, { headers: sessionHeaders() },
    );
    return data.action;
}
