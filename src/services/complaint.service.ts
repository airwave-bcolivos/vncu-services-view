
import axios from "axios";
import { api, sessionHeaders } from "@/lib/axios";

export interface ComplaintPayload {
    userId: string;
    title: string;
    description: string;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";

export interface AdminComplaint {
    complaintId: string;
    userName: string | null;
    userRole: "CLIENT" | "TECHNICIAN";
    title: string;
    description: string;
    status: "RECEIVED";
    createdAt: string | null;
}

interface AdminComplaintsPage {
    content: AdminComplaint[];
    page: number;
    totalPages: number;
    totalElements: number;
    last: boolean;
}

export async function getUnattendedComplaints(page: number, signal: AbortSignal) {
    const { data } = await api.get<AdminComplaintsPage>("/api/v1/admin/complaints", {
        baseURL: API_URL,
        headers: sessionHeaders(),
        params: { page },
        signal,
    });
    return data;
}

export const complaintService = {
    createComplaint: async (data: ComplaintPayload): Promise<void> => {
        try {
            await axios.post(
                `${API_URL}/api/v1/complaints`,
                {
                    userId: data.userId,
                    title: data.title,
                    description: data.description,
                },
                {
                    headers: {
                        "Content-Type": "application/json",
                    },
                }
            );
        } catch (error) {
            if (axios.isAxiosError(error)) {
                const message =
                    error.response?.data?.message ||
                    error.response?.data?.error ||
                    "No se pudo registrar el reclamo. Inténtalo nuevamente.";

                throw new Error(message);
            }

            throw new Error("Ocurrió un error inesperado al registrar el reclamo.");
        }
    },
};
