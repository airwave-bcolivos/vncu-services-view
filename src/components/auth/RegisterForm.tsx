"use client";

import { useEffect, useRef, useState } from "react";
import { isAxiosError } from "axios";
import { useForm } from "react-hook-form";
import { useRouter } from "next/navigation"; // Importamos el enrutador de Next.js
import SpecialtyCatalogStatus from "@/components/jobs/specialty-catalog-status";
import { useActiveSpecialties } from "@/hooks/use-active-specialties";
import { authService } from "../../services/auth.service";
import { RegisterClientPayload, RegisterTechnicianPayload } from "../../types/auth";

interface RegisterFormProps {
  role: "CLIENT" | "TECHNICIAN";
}

type RegisterFormData = RegisterClientPayload & RegisterTechnicianPayload & {
  confirmPassword: string;
};

type DniCheckStatus = "idle" | "checking" | "valid" | "mismatch" | "invalid" | "error";

interface DniCheckState {
  status: DniCheckStatus;
  message: string;
  checkedKey?: string;
}

const INITIAL_DNI_CHECK: DniCheckState = {
  status: "idle",
  message: "",
};

const normalizeField = (value?: string) => (value ?? "").trim().replace(/\s+/g, " ").toUpperCase();

const buildCheckKey = (dni: string, names?: string, lastname?: string, secondLastname?: string) =>
  `${dni.trim()}|${normalizeField(names)}|${normalizeField(lastname)}|${normalizeField(secondLastname)}`;

export default function RegisterForm({ role }: RegisterFormProps) {
  const catalog = useActiveSpecialties(role === "TECHNICIAN");
  const router = useRouter(); // Inicializamos el enrutador
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error", text: string } | null>(null);
  const [dniCheck, setDniCheck] = useState<DniCheckState>(INITIAL_DNI_CHECK);
  const validationSeqRef = useRef(0);

  const {
    register,
    handleSubmit,
    watch,
    reset,
    getValues,
    formState: { errors }
  } = useForm<RegisterFormData>({
    mode: "onChange",
    defaultValues: { address: "" },
  });

  const selectedDocumentType = watch("documentTypeCode");
  const passwordValue = watch("password");

  useEffect(() => {
    if (selectedDocumentType !== "DNI") {
      validationSeqRef.current += 1;
      setDniCheck(INITIAL_DNI_CHECK);
    }
  }, [selectedDocumentType]);

  const verifyDni = async (overrideValues?: Partial<RegisterFormData>): Promise<DniCheckState> => {
    const values = { ...getValues(), ...overrideValues };
    const docType = values.documentTypeCode;
    const dni = (values.documentId ?? "").trim();

    if (docType !== "DNI" || !/^[0-9]{8}$/.test(dni)) {
      setDniCheck(INITIAL_DNI_CHECK);
      return INITIAL_DNI_CHECK;
    }

    const key = buildCheckKey(dni, values.names, values.lastname, values.secondLastname);
    if (dniCheck.checkedKey === key && dniCheck.status !== "idle" && dniCheck.status !== "error" && dniCheck.status !== "checking") {
      return dniCheck;
    }

    const requestSeq = ++validationSeqRef.current;
    setDniCheck({ status: "checking", message: "Validando DNI..." });

    try {
      const response = await authService.validateDni({
        dni,
        names: values.names?.trim(),
        lastname: values.lastname?.trim(),
        secondLastname: values.secondLastname?.trim(),
      });

      if (requestSeq !== validationSeqRef.current) {
        return dniCheck;
      }

      let nextState: DniCheckState;
      if (!response.valid) {
        nextState = { status: "invalid", message: response.message, checkedKey: key };
      } else if (!response.identityMatches) {
        nextState = { status: "mismatch", message: response.message, checkedKey: key };
      } else {
        nextState = { status: "valid", message: response.message, checkedKey: key };
      }
      setDniCheck(nextState);
      return nextState;
    } catch (error: unknown) {
      if (requestSeq !== validationSeqRef.current) {
        return dniCheck;
      }
      const errorMsg =
        isAxiosError<{ message?: string }>(error) && error.response?.data?.message
          ? error.response.data.message
          : "No se pudo validar el DNI en este momento. Intenta nuevamente.";
      const errorState: DniCheckState = { status: "error", message: errorMsg };
      setDniCheck(errorState);
      return errorState;
    }
  };

  const handleIdentityFieldBlur = () => {
    if (getValues("documentTypeCode") === "DNI" && /^[0-9]{8}$/.test((getValues("documentId") ?? "").trim())) {
      void verifyDni();
    }
  };

  const onSubmit = async (data: RegisterFormData) => {
    setIsLoading(true);
    setMessage(null);

    if (data.documentTypeCode === "DNI") {
      const check = await verifyDni(data);
      if (check.status !== "valid") {
        setMessage({
          type: "error",
          text: check.message || "El DNI ingresado no es correcto.",
        });
        setIsLoading(false);
        return;
      }
    }

    const { confirmPassword, ...backendData } = data;

    try {
      if (role === "CLIENT") {
        const payload: RegisterClientPayload = {
          email: data.email.trim(),
          password: data.password,
          names: data.names.trim(),
          lastname: data.lastname.trim(),
          secondLastname: data.secondLastname?.trim(),
          documentTypeCode: data.documentTypeCode,
          documentId: data.documentId.trim(),
          phoneNumber: data.phoneNumber?.trim(),
          address: data.address?.trim() ?? "",
        };
        await authService.registerClient(payload);
      } else {
        const payload: RegisterTechnicianPayload = {
          ...backendData,
          email: data.email.trim(),
          names: data.names.trim(),
          lastname: data.lastname.trim(),
          secondLastname: data.secondLastname?.trim(),
          documentId: data.documentId.trim(),
          bioDescription: data.bioDescription?.trim(),
        };
        await authService.registerTechnician(payload);
      }

      setMessage({ type: "success", text: "¡Registro exitoso! Redirigiendo al inicio de sesión..." });
      setDniCheck(INITIAL_DNI_CHECK);
      reset();

      // Esperamos 1.5 segundos para que el usuario lea el mensaje y luego redirigimos a /login
      setTimeout(() => {
        router.push("/login");
      }, 1500);

    } catch (error: unknown) {
      console.error(error);
      const apiMessage =
        isAxiosError<{ message?: string }>(error) && typeof error.response?.data?.message === "string"
          ? error.response.data.message
          : null;
      setMessage({
        type: "error",
        text: apiMessage || "Hubo un error al registrar. Verifica los datos o tu conexión al servidor.",
      });
      setIsLoading(false);
    }
  };

  const onError = () => {
    setMessage({ type: "error", text: "Por favor, completa todas las casillas requeridas correctamente." });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit, onError)} className="space-y-4 text-left">

      {/* MENSAJE GLOBAL */}
      {message && (
        <div className={`p-3 rounded mb-4 text-sm font-semibold ${message.type === 'success' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
          {message.text}
        </div>
      )}

      {/* 1. CAMPOS COMPARTIDOS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Nombres *</label>
          <input
            {...register("names", {
              required: "Los nombres son obligatorios",
              onBlur: handleIdentityFieldBlur,
            })}
            type="text"
            className={`w-full p-2 border rounded focus:ring-blue-500 focus:border-blue-500 ${errors.names ? 'border-red-500' : 'border-gray-300'}`}
          />
          {errors.names && <p className="text-red-500 text-xs mt-1">{errors.names.message as string}</p>}
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Apellido Paterno *</label>
          <input
            {...register("lastname", {
              required: "El apellido paterno es obligatorio",
              onBlur: handleIdentityFieldBlur,
            })}
            type="text"
            className={`w-full p-2 border rounded focus:ring-blue-500 focus:border-blue-500 ${errors.lastname ? 'border-red-500' : 'border-gray-300'}`}
          />
          {errors.lastname && <p className="text-red-500 text-xs mt-1">{errors.lastname.message as string}</p>}
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Apellido Materno *</label>
          <input
            {...register("secondLastname", {
              required: "El apellido materno es obligatorio",
              onBlur: handleIdentityFieldBlur,
            })}
            type="text"
            className={`w-full p-2 border rounded focus:ring-blue-500 focus:border-blue-500 ${errors.secondLastname ? 'border-red-500' : 'border-gray-300'}`}
          />
          {errors.secondLastname && <p className="text-red-500 text-xs mt-1">{errors.secondLastname.message as string}</p>}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Tipo de Documento *</label>
          <select
            {...register("documentTypeCode", { required: "Selecciona el tipo de documento" })}
            className={`w-full p-2 border rounded bg-white focus:ring-blue-500 focus:border-blue-500 ${errors.documentTypeCode ? 'border-red-500' : 'border-gray-300'}`}
          >
            <option value="">Seleccione...</option>
            <option value="DNI">DNI</option>
            <option value="CE">Carnet de Extranjería</option>
          </select>
          {errors.documentTypeCode && <p className="text-red-500 text-xs mt-1">{errors.documentTypeCode.message as string}</p>}
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Número de Documento *</label>
          <input
            {...register("documentId", {
              required: "El número de documento es obligatorio",
              validate: (value) => {
                if (selectedDocumentType === "DNI") {
                  return /^[0-9]{8}$/.test(value) || "El DNI debe tener exactamente 8 números";
                }
                return true;
              },
              onBlur: () => {
                void verifyDni();
              },
            })}
            type="text"
            className={`w-full p-2 border rounded focus:ring-blue-500 focus:border-blue-500 ${
              errors.documentId || dniCheck.status === "invalid" || dniCheck.status === "mismatch" || dniCheck.status === "error"
                ? 'border-red-500'
                : dniCheck.status === "valid"
                ? 'border-green-500'
                : 'border-gray-300'
            }`}
          />
          {errors.documentId && <p className="text-red-500 text-xs mt-1">{errors.documentId.message as string}</p>}
          {!errors.documentId && selectedDocumentType === "DNI" && dniCheck.status !== "idle" && (
            <p
              className={`text-xs mt-1 font-medium ${
                dniCheck.status === "valid"
                  ? "text-green-600"
                  : dniCheck.status === "checking"
                  ? "text-blue-600"
                  : "text-red-600"
              }`}
            >
              {dniCheck.message}
            </p>
          )}
        </div>
      </div>

      {/* 2. CAMPOS EXCLUSIVOS DE CLIENTE */}
      {role === "CLIENT" && (
        <>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Teléfono Móvil *</label>
          <input
            {...register("phoneNumber", {
              required: "El teléfono móvil es obligatorio",
              pattern: {
                value: /^[0-9]{9}$/,
                message: "El teléfono debe tener 9 dígitos"
              }
            })}
            type="tel"
            className={`w-full p-2 border rounded focus:ring-blue-500 focus:border-blue-500 ${errors.phoneNumber ? 'border-red-500' : 'border-gray-300'}`}
          />
          {errors.phoneNumber && <p className="text-red-500 text-xs mt-1">{errors.phoneNumber.message as string}</p>}
        </div>
        <div>
          <label htmlFor="client-address" className="block text-sm font-medium text-gray-700 mb-1">Dirección</label>
          <input
            {...register("address", {
              maxLength: { value: 255, message: "La dirección no puede superar los 255 caracteres" },
              setValueAs: (value: string) => value.trim(),
            })}
            id="client-address"
            type="text"
            autoComplete="street-address"
            maxLength={255}
            placeholder="Ej: Av. Lima 123"
            className={`w-full p-2 border rounded focus:ring-blue-500 focus:border-blue-500 ${errors.address ? 'border-red-500' : 'border-gray-300'}`}
          />
          {errors.address && <p className="text-red-500 text-xs mt-1">{errors.address.message as string}</p>}
        </div>
        </>
      )}

      {/* 3. CAMPOS EXCLUSIVOS DE TÉCNICO */}
      {role === "TECHNICIAN" && (
        <>
          <div>
            <label htmlFor="registration-specialty" className="block text-sm font-medium text-gray-700 mb-1">Especialidad Principal *</label>
            <select
              id="registration-specialty"
              {...register("specialty", { required: "Debes seleccionar una especialidad" })}
              disabled={catalog.items.length === 0}
              className={`w-full p-2 border rounded bg-white focus:ring-blue-500 focus:border-blue-500 ${errors.specialty ? 'border-red-500' : 'border-gray-300'}`}
            >
              <option value="">Seleccione especialidad...</option>
              {catalog.items.map(item => <option key={item.id} value={item.code}>{item.name}</option>)}
            </select>
            <SpecialtyCatalogStatus {...catalog} count={catalog.items.length} />
            {errors.specialty && <p className="text-red-500 text-xs mt-1">{errors.specialty.message as string}</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Breve Descripción *</label>
            <textarea
              {...register("bioDescription", { required: "La descripción de experiencia es obligatoria" })}
              rows={3}
              className={`w-full p-2 border rounded focus:ring-blue-500 focus:border-blue-500 ${errors.bioDescription ? 'border-red-500' : 'border-gray-300'}`}
              placeholder="Ej: Experto en limpieza..."
            ></textarea>
            {errors.bioDescription && <p className="text-red-500 text-xs mt-1">{errors.bioDescription.message as string}</p>}
          </div>
        </>
      )}

      {/* 4. DATOS DE ACCESO */}
      <hr className="my-6 border-gray-200" />

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Correo Electrónico *</label>
        <input
          {...register("email", {
            required: "El email es obligatorio",
            pattern: {
              value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
              message: "Formato de correo inválido (ejemplo@correo.com)"
            }
          })}
          type="email"
          className={`w-full p-2 border rounded focus:ring-blue-500 focus:border-blue-500 ${errors.email ? 'border-red-500' : 'border-gray-300'}`}
        />
        {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email.message as string}</p>}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Contraseña *</label>
          <input
            {...register("password", {
              required: "La contraseña es obligatoria",
              minLength: { value: 6, message: "Debe tener al menos 6 caracteres" }
            })}
            type="password"
            className={`w-full p-2 border rounded focus:ring-blue-500 focus:border-blue-500 ${errors.password ? 'border-red-500' : 'border-gray-300'}`}
          />
          {errors.password && <p className="text-red-500 text-xs mt-1">{errors.password.message as string}</p>}
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Confirmar Contraseña *</label>
          <input
            {...register("confirmPassword", {
              required: "Debes confirmar tu contraseña",
              validate: (value) => value === passwordValue || "Las contraseñas no coinciden"
            })}
            type="password"
            className={`w-full p-2 border rounded focus:ring-blue-500 focus:border-blue-500 ${errors.confirmPassword ? 'border-red-500' : 'border-gray-300'}`}
          />
          {errors.confirmPassword && <p className="text-red-500 text-xs mt-1">{errors.confirmPassword.message as string}</p>}
        </div>
      </div>

      <button
        type="submit"
        disabled={isLoading || (role === "TECHNICIAN" && catalog.items.length === 0)}
        className="w-full mt-6 bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-4 rounded transition-colors disabled:bg-blue-400"
      >
        {isLoading ? "Enviando al servidor..." : "Crear mi cuenta"}
      </button>
    </form>
  );
}
