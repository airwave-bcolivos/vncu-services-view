import { api } from "../lib/axios";
import {
  RegisterClientPayload,
  RegisterTechnicianPayload,
  LoginPayload,
  LoginResponse,
  ValidateDniPayload,
  ValidateDniResponse,
} from "../types/auth";

export const authService = {
  validateDni: async (data: ValidateDniPayload): Promise<ValidateDniResponse> => {
    const response = await api.post<ValidateDniResponse>("/api/v1/users/validate-dni", data);
    return response.data;
  },

  registerClient: async (data: RegisterClientPayload) => {
    const response = await api.post("/api/v1/users/register/client", data);
    return response.data;
  },

  registerTechnician: async (data: RegisterTechnicianPayload) => {
    const response = await api.post("/api/v1/users/register/technician", data);
    return response.data;
  },

  login: async (data: LoginPayload): Promise<LoginResponse> => {
    const response = await api.post("/api/v1/auth/login", data);
    return response.data;
  },
};