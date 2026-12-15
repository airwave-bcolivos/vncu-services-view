"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { isAxiosError } from "axios";
import Header from "@/components/header/header";
import { getStatistics, type Period, type Statistics } from "@/services/statistics.service";

function limaToday() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Lima" }).format(new Date());
}

function preset(value: string): Period {
  const endDate = limaToday();
  const start = new Date(endDate + "T00:00:00Z");
  start.setUTCDate(value === "month" ? 1 : start.getUTCDate() - Number(value) + 1);
  return { startDate: start.toISOString().slice(0, 10), endDate };
}

function Cards({ counts }: { counts: number[] }) {
  return (
    <dl className="grid gap-4 sm:grid-cols-3">
      {["Total", "Usuarios", "MOs"].map((label, i) => (
        <div key={label} className={`rounded-2xl p-6 shadow-sm ${i === 0
          ? "bg-blue-700 text-white" : "bg-white dark:bg-gray-800"}`}>
          <dt className="text-sm font-semibold">{label}</dt>
          <dd className="mt-2 text-4xl font-bold tabular-nums">{counts[i].toLocaleString("es-PE")}</dd>
        </div>
      ))}
    </dl>
  );
}

const field = "block mt-1 rounded-xl border border-gray-300 p-3 bg-white dark:bg-gray-800 dark:border-gray-600 w-full";
const button = "rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700";

export default function UserStatisticsPage() {
  const router = useRouter();
  const [query, setQuery] = useState<{ period?: Period }>({});
  const [data, setData] = useState<Statistics>();
  const [error, setError] = useState("");
  const [selection, setSelection] = useState("28");
  const [dates, setDates] = useState<Period>({ startDate: "", endDate: "" });

  function load(period?: Period) {
    setError("");
    setData(undefined);
    setQuery({ period });
  }

  useEffect(() => {
    const controller = new AbortController();
    function checkSession() {
      const token = localStorage.getItem("vncu_token");
      if (!token || localStorage.getItem("vncu_role") !== "ADMIN") {
        controller.abort();
        setData(undefined);
        router.replace(token ? "/" : "/login");
        return false;
      }
      return true;
    }
    if (!checkSession()) return;
    window.addEventListener("storage", checkSession);
    window.addEventListener("auth-change", checkSession);
    getStatistics(controller.signal, query.period).then(result => {
      if (controller.signal.aborted) return;
      setData(result);
      setDates({ startDate: result.startDate, endDate: result.endDate });
    }).catch(err => {
      if (controller.signal.aborted) return;
      const status = isAxiosError(err) ? err.response?.status : undefined;
      if (status === 401) {
        ["vncu_token", "vncu_role", "vncu_user_id"].forEach(key => localStorage.removeItem(key));
        window.dispatchEvent(new Event("auth-change"));
      } else if (status === 403) {
        router.replace("/");
      } else {
        setError(status === 400 ? "Revisa el rango de fechas." : "No se pudieron cargar las estadísticas.");
      }
    });
    return () => {
      controller.abort();
      window.removeEventListener("storage", checkSession);
      window.removeEventListener("auth-change", checkSession);
    };
  }, [query, router]);

  function reset() {
    setSelection("28");
    load();
  }

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 dark:bg-gray-900 dark:text-white">
      <Header />
      <main className="mx-auto max-w-6xl space-y-6 px-5 py-10">
        <div>
          <p className="mb-2 text-sm font-bold uppercase tracking-widest text-blue-600 dark:text-blue-400">Administración</p>
          <h1 className="text-3xl font-bold">Estadísticas de usuarios</h1>
        </div>
        {error ? (
          <div role="alert" className="space-y-4">
            <p>{error}</p>
            <button className={button} onClick={() => load(query.period)}>Reintentar</button>
            <button className="ml-4" onClick={reset}>Restablecer</button>
          </div>
        ) : !data ? <p role="status">Cargando estadísticas…</p> : (
          <>
            <h2 className="text-xl font-bold">Registros históricos</h2>
            <Cards counts={[data.totalRegistered, data.totalClients, data.totalTechnicians]} />
            <h2 className="pt-4 text-xl font-bold">Nuevos registros</h2>
            <form className="flex flex-wrap items-end gap-4 text-sm" onSubmit={event => {
              event.preventDefault();
              load(selection === "custom" ? dates : preset(selection));
            }}>
              <label>Periodo
                <select className={field} value={selection} onChange={event => {
                  const value = event.target.value;
                  setSelection(value);
                  if (value !== "custom") setDates(preset(value));
                }}>
                  <option value="1">Hoy</option>
                  {[7, 28, 90].map(days => <option key={days} value={days}>Últimos {days} días</option>)}
                  <option value="month">Este mes</option>
                  <option value="custom">Personalizado</option>
                </select>
              </label>
              {(["startDate", "endDate"] as const).map(key => (
                <label key={key}>{key === "startDate" ? "Desde" : "Hasta"}
                  <input type="date" required className={field} value={dates[key]} max={limaToday()}
                    min={key === "endDate" ? dates.startDate : "0001-01-01"}
                    onChange={event => {
                      setSelection("custom");
                      setDates({ ...dates, [key]: event.target.value });
                    }} />
                </label>
              ))}
              <button className={button}>Aplicar</button>
              <button type="button" className="p-3 font-semibold" onClick={reset}>Restablecer</button>
            </form>
            <p className="text-sm">Del {data.startDate.split("-").reverse().join("/")} al {data.endDate.split("-").reverse().join("/")} · Hora de Perú</p>
            <Cards counts={[data.totalNewRegistered, data.newClients, data.newTechnicians]} />
            {!data.totalNewRegistered && <p>No hubo registros en este periodo.</p>}
          </>
        )}
      </main>
    </div>
  );
}
