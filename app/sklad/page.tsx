"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type TubeStatus = "available" | "reserved" | "issued" | "remainder" | "scrap";

type Tube = {
  id: string;
  warehouse_number: string;
  diameter_mm: number;
  wall_thickness_mm: number;
  steel_grade: string | null;
  melt_number: string | null;
  certificate_number: string | null;
  certificate_date: string | null;
  original_length_mm: number;
  current_length_mm: number;
  weight_kg: number | null;
  status: TubeStatus;
  ntd: string | null;
  batch_number: string | null;
  manufacturer_tube_number: string | null;
  strength_class: string | null;
  manufacturer_id: string | null;
  manufacturer_name: string | null;
  supplier: string | null;
  invoice_number: string | null;
  note: string | null;
};

type Manufacturer = {
  id: string;
  name: string;
  city: string | null;
  group_name: string | null;
};

type NtdDocument = {
  id: string;
  document_number: string;
  document_type: string;
  description: string | null;
  manufacturer_id: string | null;
};

const STEEL_GRADES = ["", "10Г2Б", "10Г2Б-ХЛ", "09Г2С", "17Г1С", "17Г1С-У"];

const STRENGTH_CLASSES = [
  "",
  "К42",
  "К48",
  "К52",
  "К55",
  "К56",
  "К60",
] as const;

const STATUS_CONFIG: Record<
  TubeStatus,
  { label: string; className: string }
> = {
  available: {
    label: "В наличии",
    className: "bg-[#1D9E75]/20 text-[#1D9E75] ring-1 ring-[#1D9E75]/40",
  },
  reserved: {
    label: "Зарезервировано",
    className: "bg-yellow-500/20 text-yellow-400 ring-1 ring-yellow-500/40",
  },
  issued: {
    label: "Выдано",
    className: "bg-zinc-500/20 text-zinc-400 ring-1 ring-zinc-500/40",
  },
  remainder: {
    label: "Остаток",
    className: "bg-blue-500/20 text-blue-400 ring-1 ring-blue-500/40",
  },
  scrap: {
    label: "Лом",
    className: "bg-red-500/20 text-red-400 ring-1 ring-red-500/40",
  },
};

function calcWeightKg(
  diameterMm: number,
  wallMm: number,
  lengthMm: number,
): number {
  return 0.02466 * wallMm * (diameterMm - wallMm) * (lengthMm / 1000);
}

function formatSize(diameter: number, wall: number) {
  return `${diameter}×${wall}`;
}

function dash(value: string | null | undefined) {
  return value?.trim() ? value : "—";
}

function formatWarehouseNumber(count: number) {
  return `Т-${String(count + 1).padStart(3, "0")}`;
}

const emptyForm = {
  diameter_mm: "",
  wall_thickness_mm: "",
  steel_grade: "",
  strength_class: "",
  ntd: "",
  manufacturer_id: "",
  ntd_id: "",
  batch_number: "",
  manufacturer_tube_number: "",
  melt_number: "",
  certificate_number: "",
  certificate_date: "",
  length_mm: "",
  supplier: "",
  invoice_number: "",
  note: "",
};

const supabase = createClient();

export default function SkladPage() {
  const [tab, setTab] = useState<"ostatki" | "prihod">("ostatki");
  const [tubes, setTubes] = useState<Tube[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [nextWarehouseNumber, setNextWarehouseNumber] = useState("");
  const [nextNumberLoading, setNextNumberLoading] = useState(false);
  const [manufacturers, setManufacturers] = useState<Manufacturer[]>([]);
  const [ntdDocuments, setNtdDocuments] = useState<NtdDocument[]>([]);
  const [filteredNtd, setFilteredNtd] = useState<NtdDocument[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [minLengthFilter, setMinLengthFilter] = useState("");
  const [editingTube, setEditingTube] = useState<Tube | null>(null);
  const [editForm, setEditForm] = useState<any>(null);
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const loadNextWarehouseNumber = useCallback(async () => {
    setNextNumberLoading(true);

    const { count, error: countError } = await supabase
      .from("tubes")
      .select("*", { count: "exact", head: true });

    if (countError) {
      setNextWarehouseNumber("");
    } else {
      setNextWarehouseNumber(formatWarehouseNumber(count ?? 0));
    }

    setNextNumberLoading(false);
  }, []);

  const loadTubes = useCallback(async () => {
    setLoading(true);
    setError(null);

    const { data, error: fetchError } = await supabase
      .from("tubes")
      .select(`
        id, warehouse_number, diameter_mm, wall_thickness_mm,
        steel_grade, melt_number, certificate_number, certificate_date,
        original_length_mm, current_length_mm, weight_kg,
        status, ntd, batch_number, manufacturer_tube_number,
        strength_class, manufacturer_id, supplier, invoice_number, note,
        manufacturers(name)
      `)
      .order("warehouse_number");

    if (fetchError) {
      setError(fetchError.message);
      setTubes([]);
    } else {
      setTubes(
        ((data ?? []) as Array<{
          manufacturers?: { name?: string } | { name?: string }[] | null;
          [key: string]: unknown;
        }>).map((t) => {
          const mfr = t.manufacturers;
          const manufacturer_name = Array.isArray(mfr)
            ? mfr[0]?.name ?? null
            : mfr?.name ?? null;

          return {
            ...t,
            manufacturer_name,
          };
        }) as Tube[],
      );
    }

    setLoading(false);
  }, []);

  const loadDictionaries = useCallback(async () => {
    const [{ data: mfrs }, { data: ntds }] = await Promise.all([
      supabase
        .from("manufacturers")
        .select("id, name, city, group_name")
        .order("name"),
      supabase
        .from("ntd_documents")
        .select("id, document_number, document_type, description, manufacturer_id")
        .order("document_number"),
    ]);
    setManufacturers(mfrs ?? []);
    setNtdDocuments(ntds ?? []);
    setFilteredNtd(ntds ?? []);
  }, []);

  const filteredTubes = useMemo(() => {
    const q = search.trim().toLowerCase();

    return tubes.filter((tube) => {
      if (statusFilter && tube.status !== statusFilter) {
        return false;
      }

      if (
        minLengthFilter &&
        tube.current_length_mm < Number(minLengthFilter)
      ) {
        return false;
      }

      if (!q) {
        return true;
      }

      return [
        tube.warehouse_number,
        tube.diameter_mm,
        tube.wall_thickness_mm,
        tube.steel_grade,
        tube.strength_class,
        tube.manufacturer_name,
        tube.ntd,
        tube.manufacturer_tube_number,
        tube.melt_number,
        tube.certificate_number,
        tube.batch_number,
        tube.supplier,
        tube.invoice_number,
      ].some((value) => value?.toString().toLowerCase().includes(q));
    });
  }, [tubes, search, statusFilter, minLengthFilter]);

  useEffect(() => {
    loadTubes();
  }, [loadTubes]);

  useEffect(() => {
    loadDictionaries();
  }, [loadDictionaries]);

  useEffect(() => {
    if (tab === "prihod") {
      loadNextWarehouseNumber();
    }
  }, [tab, loadNextWarehouseNumber]);

  function handleManufacturerChange(manufacturerId: string) {
    setForm({ ...form, manufacturer_id: manufacturerId, ntd_id: "", ntd: "" });
    if (!manufacturerId) {
      setFilteredNtd(ntdDocuments);
    } else {
      setFilteredNtd(
        ntdDocuments.filter(
          (n) =>
            n.manufacturer_id === manufacturerId || n.manufacturer_id === null,
        ),
      );
    }
  }

  function handleNtdChange(ntdId: string) {
    const selected = ntdDocuments.find((n) => n.id === ntdId);
    setForm({
      ...form,
      ntd_id: ntdId,
      ntd: selected ? selected.document_number : "",
    });
  }

  function openEdit(tube: Tube) {
    setEditingTube(tube);
    setEditError(null);
    setEditForm({
      diameter_mm: String(tube.diameter_mm),
      wall_thickness_mm: String(tube.wall_thickness_mm),
      steel_grade: tube.steel_grade ?? "",
      strength_class: tube.strength_class ?? "",
      manufacturer_id: tube.manufacturer_id ?? "",
      ntd: tube.ntd ?? "",
      ntd_id: "",
      batch_number: tube.batch_number ?? "",
      manufacturer_tube_number: tube.manufacturer_tube_number ?? "",
      melt_number: tube.melt_number ?? "",
      certificate_number: tube.certificate_number ?? "",
      certificate_date: tube.certificate_date ?? "",
      original_length_mm: String(tube.original_length_mm),
      current_length_mm: String(tube.current_length_mm),
      supplier: tube.supplier ?? "",
      invoice_number: tube.invoice_number ?? "",
      note: tube.note ?? "",
      status: tube.status,
    });
  }

  async function handleEditSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingTube) return;
    setEditSubmitting(true);
    setEditError(null);

    const { error } = await supabase
      .from("tubes")
      .update({
        diameter_mm: Number(editForm.diameter_mm),
        wall_thickness_mm: Number(editForm.wall_thickness_mm),
        steel_grade: editForm.steel_grade || null,
        strength_class: editForm.strength_class || null,
        manufacturer_id: editForm.manufacturer_id || null,
        ntd: editForm.ntd || null,
        batch_number: editForm.batch_number || null,
        manufacturer_tube_number: editForm.manufacturer_tube_number || null,
        melt_number: editForm.melt_number || null,
        certificate_number: editForm.certificate_number || null,
        certificate_date: editForm.certificate_date || null,
        original_length_mm: Number(editForm.original_length_mm),
        current_length_mm: Number(editForm.current_length_mm),
        supplier: editForm.supplier || null,
        invoice_number: editForm.invoice_number || null,
        note: editForm.note || null,
        status: editForm.status,
        weight_kg: calcWeightKg(
          Number(editForm.diameter_mm),
          Number(editForm.wall_thickness_mm),
          Number(editForm.original_length_mm),
        ),
      })
      .eq("id", editingTube.id);

    setEditSubmitting(false);

    if (error) {
      setEditError(error.message);
      return;
    }

    setEditingTube(null);
    setEditForm(null);
    await loadTubes();
  }

  async function handleDelete(id: string) {
    const { error } = await supabase.from("tubes").delete().eq("id", id);
    if (!error) {
      setDeleteConfirmId(null);
      await loadTubes();
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);
    setSubmitting(true);

    const diameter = Number(form.diameter_mm);
    const wall = Number(form.wall_thickness_mm);
    const length = Number(form.length_mm);

    if (!diameter || !wall || !length) {
      setFormError("Укажите диаметр, толщину стенки и длину");
      setSubmitting(false);
      return;
    }

    if (!nextWarehouseNumber) {
      setFormError("Не удалось получить складской номер");
      setSubmitting(false);
      return;
    }

    const warehouseNumber = nextWarehouseNumber;
    const weight = calcWeightKg(diameter, wall, length);

    const { error: insertError } = await supabase.from("tubes").insert({
      warehouse_number: warehouseNumber,
      diameter_mm: diameter,
      wall_thickness_mm: wall,
      steel_grade: form.steel_grade.trim() || null,
      melt_number: form.melt_number.trim() || null,
      certificate_number: form.certificate_number.trim() || null,
      certificate_date: form.certificate_date || null,
      original_length_mm: length,
      current_length_mm: length,
      weight_kg: weight,
      status: "available",
      zone: null,
      supplier: form.supplier.trim() || null,
      invoice_number: form.invoice_number.trim() || null,
      note: form.note.trim() || null,
      ntd: form.ntd.trim() || null,
      batch_number: form.batch_number.trim() || null,
      manufacturer_tube_number: form.manufacturer_tube_number.trim() || null,
      strength_class: form.strength_class.trim() || null,
      manufacturer_id: form.manufacturer_id || null,
    });

    setSubmitting(false);

    if (insertError) {
      setFormError(insertError.message);
      return;
    }

    setForm(emptyForm);
    setFormSuccess(`Труба ${warehouseNumber} добавлена на склад`);
    await loadTubes();
    await loadNextWarehouseNumber();
  }

  const inputClass =
    "w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-[#1D9E75] focus:outline-none focus:ring-1 focus:ring-[#1D9E75]";
  const readOnlyClass =
    "w-full rounded-lg border border-zinc-800 bg-zinc-800/50 px-3 py-2 text-sm text-zinc-400 cursor-not-allowed";
  const labelClass = "mb-1 block text-sm text-zinc-400";

  return (
    <div className="flex min-h-screen flex-col bg-[#0f1117] text-zinc-200">
      <header className="border-b border-zinc-800 px-6 py-6 sm:px-10">
        <div className="w-full">
          <Link
            href="/"
            className="mb-3 inline-flex items-center gap-1 text-sm text-zinc-500 transition-colors hover:text-[#1D9E75]"
          >
            ← На главную
          </Link>
          <div className="flex items-center gap-4">
            <div
              className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#1D9E75]/15 text-xl ring-1 ring-[#1D9E75]/30"
              aria-hidden
            >
              📦
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white">Склад</h1>
              <p className="text-sm text-zinc-400">
                Управление трубами на складе
              </p>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 px-3 py-4">
        <div className="w-full">
          <div className="mb-6 flex gap-2">
            <button
              type="button"
              onClick={() => setTab("ostatki")}
              className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                tab === "ostatki"
                  ? "bg-[#1D9E75] text-white"
                  : "bg-zinc-800 text-zinc-400 hover:bg-zinc-700 hover:text-white"
              }`}
            >
              Остатки
            </button>
            <button
              type="button"
              onClick={() => setTab("prihod")}
              className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                tab === "prihod"
                  ? "bg-[#1D9E75] text-white"
                  : "bg-zinc-800 text-zinc-400 hover:bg-zinc-700 hover:text-white"
              }`}
            >
              Приход
            </button>
          </div>

          {tab === "ostatki" && (
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50">
              {loading && (
                <p className="p-6 text-sm text-zinc-500">Загрузка...</p>
              )}

              {error && (
                <div className="p-6">
                  <p className="text-sm text-red-400">
                    Ошибка загрузки: {error}
                  </p>
                  <p className="mt-2 text-xs text-zinc-500">
                    Убедитесь, что таблица tubes создана в Supabase (см.
                    supabase/tubes.sql)
                  </p>
                </div>
              )}

              {!loading && !error && tubes.length === 0 && (
                <p className="p-6 text-sm text-zinc-500">
                  На складе нет труб. Добавьте приход на вкладке «Приход».
                </p>
              )}

              {!loading && !error && tubes.length > 0 && (
                <>
                  <div className="flex flex-wrap items-end gap-3 border-b border-zinc-800 p-4">
                    <div className="min-w-64 flex-1">
                      <label className={labelClass}>
                        Поиск по всем параметрам
                      </label>
                      <input
                        type="text"
                        className={inputClass}
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="530, К55, ВМЗ, плавка, сертификат, НТД..."
                      />
                    </div>
                    <div className="w-[140px]">
                      <label className={labelClass}>Длина от, мм</label>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        className={inputClass}
                        value={minLengthFilter}
                        onChange={(e) => setMinLengthFilter(e.target.value)}
                        placeholder="напр. 5000"
                      />
                    </div>
                    <div className="w-[180px]">
                      <label className={labelClass}>Статус</label>
                      <select
                        className={inputClass}
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                      >
                        <option value="">Все статусы</option>
                        {(Object.keys(STATUS_CONFIG) as TubeStatus[]).map(
                          (status) => (
                            <option key={status} value={status}>
                              {STATUS_CONFIG[status].label}
                            </option>
                          ),
                        )}
                      </select>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSearch("");
                        setMinLengthFilter("");
                        setStatusFilter("");
                      }}
                      className="rounded-lg border border-zinc-700 px-4 py-2 text-sm text-zinc-400 transition-colors hover:border-zinc-600 hover:text-white"
                    >
                      Сбросить
                    </button>
                  </div>

                  {filteredTubes.length === 0 && (
                    <p className="p-6 text-sm text-zinc-500">
                      Ничего не найдено. Измените параметры поиска или фильтра.
                    </p>
                  )}

                  {filteredTubes.length > 0 && (
                <div>
                  <table className="w-full table-fixed text-left text-xs">
                    <thead>
                      <tr className="border-b border-zinc-800 text-zinc-400">
                        <th className="px-2 py-2 font-medium" style={{ width: "80px" }}>Складской №</th>
                        <th className="px-2 py-2 font-medium" style={{ width: "90px" }}>
                          Диаметр×стенка
                        </th>
                        <th className="px-2 py-2 font-medium" style={{ width: "80px" }}>Марка стали</th>
                        <th className="px-2 py-2 font-medium" style={{ width: "80px" }}>
                          Класс прочности
                        </th>
                        <th className="px-2 py-2 font-medium" style={{ width: "160px" }}>Производитель</th>
                        <th className="px-2 py-2 font-medium" style={{ width: "140px" }}>НТД</th>
                        <th className="px-2 py-2 font-medium" style={{ width: "90px" }}>
                          № трубы (завод)
                        </th>
                        <th className="px-2 py-2 font-medium" style={{ width: "80px" }}>Плавка</th>
                        <th className="px-2 py-2 font-medium" style={{ width: "90px" }}>Сертификат</th>
                        <th className="px-2 py-2 font-medium" style={{ width: "90px" }}>
                          Исходная длина мм
                        </th>
                        <th className="px-2 py-2 font-medium" style={{ width: "90px" }}>
                          Текущая длина мм
                        </th>
                        <th className="px-2 py-2 font-medium" style={{ width: "75px" }}>Вес кг</th>
                        <th className="px-2 py-2 font-medium" style={{ width: "110px" }}>Статус</th>
                        <th className="px-2 py-2 font-medium" style={{ width: "140px" }}>Действия</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredTubes.map((tube) => {
                        const status =
                          STATUS_CONFIG[tube.status] ??
                          STATUS_CONFIG.available;

                        return (
                          <tr
                            key={tube.id}
                            className="border-b border-zinc-800/60 hover:bg-zinc-800/30"
                          >
                            <td className="px-2 py-2 font-medium text-white">
                              {tube.warehouse_number}
                            </td>
                            <td className="px-2 py-2">
                              {formatSize(
                                tube.diameter_mm,
                                tube.wall_thickness_mm,
                              )}
                            </td>
                            <td className="px-2 py-2">
                              {dash(tube.steel_grade)}
                            </td>
                            <td className="px-2 py-2">
                              {dash(tube.strength_class)}
                            </td>
                            <td className="px-2 py-2">
                              <div className="truncate" title={tube.manufacturer_name ?? "—"}>
                                {tube.manufacturer_name ?? "—"}
                              </div>
                            </td>
                            <td className="px-2 py-2">
                              <div className="truncate" title={tube.ntd ?? "—"}>
                                {tube.ntd ?? "—"}
                              </div>
                            </td>
                            <td className="px-2 py-2">
                              {dash(tube.manufacturer_tube_number)}
                            </td>
                            <td className="px-2 py-2">
                              {dash(tube.melt_number)}
                            </td>
                            <td className="px-2 py-2">
                              {dash(tube.certificate_number)}
                            </td>
                            <td className="px-2 py-2">
                              {tube.original_length_mm}
                            </td>
                            <td className="px-2 py-2">
                              {tube.current_length_mm}
                            </td>
                            <td className="px-2 py-2">
                              {tube.weight_kg != null
                                ? tube.weight_kg.toFixed(2)
                                : "—"}
                            </td>
                            <td className="px-2 py-2">
                              <span
                                className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${status.className}`}
                              >
                                {status.label}
                              </span>
                            </td>
                            <td className="px-2 py-2">
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => openEdit(tube)}
                                  className="rounded bg-zinc-700 px-2 py-1 text-xs text-zinc-200 hover:bg-zinc-600"
                                >
                                  Изменить
                                </button>
                                {deleteConfirmId === tube.id ? (
                                  <div className="flex gap-1">
                                    <button
                                      type="button"
                                      onClick={() => handleDelete(tube.id)}
                                      className="rounded bg-red-600 px-2 py-1 text-xs text-white hover:bg-red-500"
                                    >
                                      Удалить
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setDeleteConfirmId(null)}
                                      className="rounded bg-zinc-700 px-2 py-1 text-xs text-zinc-200 hover:bg-zinc-600"
                                    >
                                      Отмена
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setDeleteConfirmId(tube.id)}
                                    className="rounded bg-zinc-800 px-2 py-1 text-xs text-zinc-400 hover:bg-red-900 hover:text-red-300"
                                  >
                                    Удалить
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                  )}
                </>
              )}
            </div>
          )}

          {tab === "prihod" && (
            <form
              onSubmit={handleSubmit}
              className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-6"
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className={labelClass}>Складской номер (авто)</label>
                  <input
                    type="text"
                    readOnly
                    className={readOnlyClass}
                    value={
                      nextNumberLoading ? "Загрузка..." : nextWarehouseNumber
                    }
                  />
                </div>

                <div>
                  <label className={labelClass}>Диаметр трубы, мм</label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="0.1"
                    className={inputClass}
                    value={form.diameter_mm}
                    onChange={(e) =>
                      setForm({ ...form, diameter_mm: e.target.value })
                    }
                  />
                </div>

                <div>
                  <label className={labelClass}>Толщина стенки, мм</label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="0.1"
                    className={inputClass}
                    value={form.wall_thickness_mm}
                    onChange={(e) =>
                      setForm({ ...form, wall_thickness_mm: e.target.value })
                    }
                  />
                </div>

                <div>
                  <label className={labelClass}>Длина трубы, мм</label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="1"
                    className={inputClass}
                    value={form.length_mm}
                    onChange={(e) =>
                      setForm({ ...form, length_mm: e.target.value })
                    }
                  />
                </div>

                <div>
                  <label className={labelClass}>Марка стали</label>
                  <select
                    className={inputClass}
                    value={form.steel_grade}
                    onChange={(e) =>
                      setForm({ ...form, steel_grade: e.target.value })
                    }
                  >
                    {STEEL_GRADES.map((grade) => (
                      <option key={grade || "empty"} value={grade}>
                        {grade || "—"}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={labelClass}>Класс прочности</label>
                  <select
                    className={inputClass}
                    value={form.strength_class}
                    onChange={(e) =>
                      setForm({ ...form, strength_class: e.target.value })
                    }
                  >
                    {STRENGTH_CLASSES.map((cls) => (
                      <option key={cls || "empty"} value={cls}>
                        {cls || "—"}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={labelClass}>Производитель</label>
                  <select
                    className={inputClass}
                    value={form.manufacturer_id}
                    onChange={(e) => handleManufacturerChange(e.target.value)}
                  >
                    <option value="">— не указан —</option>
                    {manufacturers.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                        {m.city ? ` (${m.city})` : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={labelClass}>НТД на трубу</label>
                  <select
                    className={inputClass}
                    value={form.ntd_id}
                    onChange={(e) => handleNtdChange(e.target.value)}
                  >
                    <option value="">— не указан —</option>
                    {filteredNtd.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.document_number}
                        {n.description ? ` — ${n.description}` : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={labelClass}>Номер партии</label>
                  <input
                    type="text"
                    className={inputClass}
                    value={form.batch_number}
                    onChange={(e) =>
                      setForm({ ...form, batch_number: e.target.value })
                    }
                  />
                </div>

                <div>
                  <label className={labelClass}>
                    Номер трубы завода-изготовителя
                  </label>
                  <input
                    type="text"
                    className={inputClass}
                    value={form.manufacturer_tube_number}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        manufacturer_tube_number: e.target.value,
                      })
                    }
                    placeholder="из сертификата"
                  />
                </div>

                <div>
                  <label className={labelClass}>Номер плавки</label>
                  <input
                    type="text"
                    className={inputClass}
                    value={form.melt_number}
                    onChange={(e) =>
                      setForm({ ...form, melt_number: e.target.value })
                    }
                  />
                </div>

                <div>
                  <label className={labelClass}>Номер сертификата</label>
                  <input
                    type="text"
                    className={inputClass}
                    value={form.certificate_number}
                    onChange={(e) =>
                      setForm({ ...form, certificate_number: e.target.value })
                    }
                  />
                </div>

                <div>
                  <label className={labelClass}>Дата сертификата</label>
                  <input
                    type="date"
                    className={inputClass}
                    value={form.certificate_date}
                    onChange={(e) =>
                      setForm({ ...form, certificate_date: e.target.value })
                    }
                  />
                </div>

                <div>
                  <label className={labelClass}>Номер накладной</label>
                  <input
                    type="text"
                    className={inputClass}
                    value={form.invoice_number}
                    onChange={(e) =>
                      setForm({ ...form, invoice_number: e.target.value })
                    }
                  />
                </div>

                <div className="sm:col-span-2 lg:col-span-3">
                  <label className={labelClass}>Примечание</label>
                  <input
                    type="text"
                    className={inputClass}
                    value={form.note}
                    onChange={(e) =>
                      setForm({ ...form, note: e.target.value })
                    }
                  />
                </div>
              </div>

              {formError && (
                <p className="mt-4 text-sm text-red-400">{formError}</p>
              )}
              {formSuccess && (
                <p className="mt-4 text-sm text-[#1D9E75]">{formSuccess}</p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="mt-6 rounded-lg bg-[#1D9E75] px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#1a8a66] disabled:opacity-50"
              >
                {submitting ? "Добавление..." : "Добавить на склад"}
              </button>
            </form>
          )}
        </div>
      </main>

      {editingTube && editForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-zinc-700 bg-zinc-900 p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-white">
                Редактирование — {editingTube.warehouse_number}
              </h2>
              <button
                type="button"
                onClick={() => setEditingTube(null)}
                className="text-xl text-zinc-400 hover:text-white"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleEditSubmit}>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className={labelClass}>Диаметр, мм</label>
                  <input
                    type="number"
                    className={inputClass}
                    value={editForm.diameter_mm}
                    onChange={(e) =>
                      setEditForm({ ...editForm, diameter_mm: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className={labelClass}>Стенка, мм</label>
                  <input
                    type="number"
                    className={inputClass}
                    value={editForm.wall_thickness_mm}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        wall_thickness_mm: e.target.value,
                      })
                    }
                  />
                </div>
                <div>
                  <label className={labelClass}>Исходная длина, мм</label>
                  <input
                    type="number"
                    className={inputClass}
                    value={editForm.original_length_mm}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        original_length_mm: e.target.value,
                      })
                    }
                  />
                </div>
                <div>
                  <label className={labelClass}>Текущая длина, мм</label>
                  <input
                    type="number"
                    className={inputClass}
                    value={editForm.current_length_mm}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        current_length_mm: e.target.value,
                      })
                    }
                  />
                </div>
                <div>
                  <label className={labelClass}>Марка стали</label>
                  <select
                    className={inputClass}
                    value={editForm.steel_grade}
                    onChange={(e) =>
                      setEditForm({ ...editForm, steel_grade: e.target.value })
                    }
                  >
                    {STEEL_GRADES.map((g) => (
                      <option key={g || "e"} value={g}>
                        {g || "—"}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Класс прочности</label>
                  <select
                    className={inputClass}
                    value={editForm.strength_class}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        strength_class: e.target.value,
                      })
                    }
                  >
                    {STRENGTH_CLASSES.map((c) => (
                      <option key={c || "e"} value={c}>
                        {c || "—"}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Статус</label>
                  <select
                    className={inputClass}
                    value={editForm.status}
                    onChange={(e) =>
                      setEditForm({ ...editForm, status: e.target.value })
                    }
                  >
                    {(Object.keys(STATUS_CONFIG) as TubeStatus[]).map((s) => (
                      <option key={s} value={s}>
                        {STATUS_CONFIG[s].label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Производитель</label>
                  <select
                    className={inputClass}
                    value={editForm.manufacturer_id}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        manufacturer_id: e.target.value,
                      })
                    }
                  >
                    <option value="">— не указан —</option>
                    {manufacturers.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>НТД</label>
                  <input
                    type="text"
                    className={inputClass}
                    value={editForm.ntd}
                    onChange={(e) =>
                      setEditForm({ ...editForm, ntd: e.target.value })
                    }
                    placeholder="ТУ или ГОСТ"
                  />
                </div>
                <div>
                  <label className={labelClass}>Номер плавки</label>
                  <input
                    type="text"
                    className={inputClass}
                    value={editForm.melt_number}
                    onChange={(e) =>
                      setEditForm({ ...editForm, melt_number: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className={labelClass}>Номер сертификата</label>
                  <input
                    type="text"
                    className={inputClass}
                    value={editForm.certificate_number}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        certificate_number: e.target.value,
                      })
                    }
                  />
                </div>
                <div>
                  <label className={labelClass}>№ трубы завода</label>
                  <input
                    type="text"
                    className={inputClass}
                    value={editForm.manufacturer_tube_number}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        manufacturer_tube_number: e.target.value,
                      })
                    }
                  />
                </div>
                <div>
                  <label className={labelClass}>Партия</label>
                  <input
                    type="text"
                    className={inputClass}
                    value={editForm.batch_number}
                    onChange={(e) =>
                      setEditForm({ ...editForm, batch_number: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className={labelClass}>Поставщик</label>
                  <input
                    type="text"
                    className={inputClass}
                    value={editForm.supplier}
                    onChange={(e) =>
                      setEditForm({ ...editForm, supplier: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className={labelClass}>Накладная</label>
                  <input
                    type="text"
                    className={inputClass}
                    value={editForm.invoice_number}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        invoice_number: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="sm:col-span-2 lg:col-span-3">
                  <label className={labelClass}>Примечание</label>
                  <input
                    type="text"
                    className={inputClass}
                    value={editForm.note}
                    onChange={(e) =>
                      setEditForm({ ...editForm, note: e.target.value })
                    }
                  />
                </div>
              </div>
              {editError && (
                <p className="mt-3 text-sm text-red-400">{editError}</p>
              )}
              <div className="mt-5 flex gap-3">
                <button
                  type="submit"
                  disabled={editSubmitting}
                  className="rounded-lg bg-[#1D9E75] px-5 py-2 text-sm font-medium text-white hover:bg-[#1a8a66] disabled:opacity-50"
                >
                  {editSubmitting ? "Сохранение..." : "Сохранить"}
                </button>
                <button
                  type="button"
                  onClick={() => setEditingTube(null)}
                  className="rounded-lg bg-zinc-700 px-5 py-2 text-sm font-medium text-zinc-200 hover:bg-zinc-600"
                >
                  Отмена
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
