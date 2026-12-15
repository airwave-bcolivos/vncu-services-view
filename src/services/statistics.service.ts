import { api, sessionHeaders } from "@/lib/axios";

export type Period = { startDate: string; endDate: string };

export type Statistics = Period & {
  totalClients: number;
  totalTechnicians: number;
  totalRegistered: number;
  newClients: number;
  newTechnicians: number;
  totalNewRegistered: number;
};

export async function getStatistics(signal: AbortSignal, params?: Period) {
  const response = await api.get<Statistics>("/api/v1/admin/statistics/users", {
    headers: sessionHeaders(), params, signal,
  });
  return response.data;
}
