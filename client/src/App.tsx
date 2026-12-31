import { useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import {
  CalendarDays, Users, Sparkles, Wallet, Palette, Plus, ChevronLeft, ChevronRight,
  Copy, MessageCircle, Pencil, Trash2, Check, Clock, Search, Cake, RotateCcw,
  Link2, Send, UserPlus, AlertTriangle, X, Banknote, TrendingUp, Gift,
} from "lucide-react";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api, type ApiResponse } from "./api";

const FIELDS = actionFields<typeof Actions>();

type State = ApiResponse<typeof api, "getState">;
type Client = State["clients"][number];
type Service = State["services"][number];
type Appointment = State["appointments"][number];
type Settings = State["settings"];
type Status = Appointment["status"];
type Payment = Appointment["paymentMethod"];
type Tab = "agenda" | "clientes" | "servicos" | "financeiro" | "personalizar";

const THEMES: Record<string, { label: string; accent: string; soft: string }> = {
  framboesa: { label: "Framboesa", accent: "#be185d", soft: "#fce7f1" },
  vinho: { label: "Vinho", accent: "#881337", soft: "#ffe4e6" },
  roxo: { label: "Roxo", accent: "#7e22ce", soft: "#f3e8ff" },
  dourado: { label: "Dourado", accent: "#b45309", soft: "#fef3c7" },
  verde: { label: "Verde sálvia", accent: "#15803d", soft: "#dcfce7" },
  azul: { label: "Azul sereno", accent: "#0369a1", soft: "#e0f2fe" },
};

const STATUS_META: Record<Status, { label: string; color: string }> = {
  confirmado: { label: "Confirmado", color: "var(--sage)" },
  pendente: { label: "Pendente", color: "var(--gold)" },
  concluido: { label: "Concluído", color: "var(--accent)" },
  cancelado: { label: "Cancelado", color: "var(--dim)" },
  faltou: { label: "Faltou", color: "#dc2626" },
};
const PAYMENT_LABEL: Record<Payment, string> = {
  pix: "Pix", cartao: "Cartão", dinheiro: "Dinheiro", pacote: "Pacote",
};

function brl(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
function centsToInput(cents: number): string {
  return (cents / 100).toFixed(2).replace(".", ",");
}
function parseMoney(value: string): number {
  const clean = value.replace(/[R$\s]/g, "");
  const normalized = clean.includes(",") ? clean.replace(/\./g, "").replace(",", ".") : clean;
  const n = Number(normalized);
  return Number.isFinite(n) ? Math.round(n * 100) : NaN;
}
function addDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T12:00:00`);
  d.setDate(d.getDate() + days);
  return toKey(d);
}
function toKey(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}
function diffDays(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T12:00:00`) - Date.parse(`${from}T12:00:00`)) / 86400000);
}
function fmtDateLong(dateStr: string): string {
  const s = new Date(`${dateStr}T12:00:00`).toLocaleDateString("pt-BR", {
    weekday: "long", day: "numeric", month: "long",
  });
  return s.charAt(0).toUpperCase() + s.slice(1);
}
function fmtDateShort(dateStr: string): string {
  return new Date(`${dateStr}T12:00:00`).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}
function mondayOf(dateStr: string): string {
  const d = new Date(`${dateStr}T12:00:00`);
  const offset = (d.getDay() + 6) % 7;
  return addDays(dateStr, -offset);
}
function toMinutes(time: string): number {
  const [h = 0, m = 0] = time.split(":").map(Number);
  return h * 60 + m;
}
function minutesToTime(min: number): string {
  return `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
}
function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name;
}
function isActive(a: Appointment): boolean {
  return a.status !== "cancelado" && a.status !== "faltou";
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }
}

const inputCls = "w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-[var(--text)] outline-none focus:border-[var(--accent)]";
const labelCls = "block text-sm font-medium text-[var(--text)] mb-1";
const btnPrimary = "inline-flex items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2.5 font-semibold text-white disabled:opacity-50 min-h-11";
const btnSoft = "inline-flex items-center justify-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3.5 py-2 text-sm font-semibold text-[var(--accent)] disabled:opacity-50 min-h-10";
const btnGhost = "inline-flex items-center justify-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-sm font-medium text-[var(--text)] disabled:opacity-50 min-h-10";
const cardCls = "rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[0_2px_14px_rgba(190,24,93,0.06)]";

function Field({ label, children, error }: { label: string; children: ReactNode; error?: string }) {
  return (
    <div>
      <span className={labelCls}>{label}</span>
      {children}
      {error ? <p className="mt-1 text-sm text-red-600">{error}</p> : null}
    </div>
  );
}

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <div className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-[var(--bg)] p-5 pb-safe sm:rounded-3xl">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-display text-2xl font-bold text-[var(--text)]">{title}</h2>
          <button type="button" aria-label="Fechar" onClick={onClose} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--text)]">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function EmptyState({ title, hint, action }: { title: string; hint: string; action?: ReactNode }) {
  return (
    <div className="rounded-3xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-5 py-8 text-center">
      <p className="font-display text-xl font-semibold text-[var(--text)]">{title}</p>
      <p className="mx-auto mt-1 max-w-sm text-sm text-[var(--dim)]">{hint}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function App() {
  const queryClient = useQueryClient();
  const state = useQuery({ queryKey: ["state"], queryFn: () => api.getState({}) });
  const [tab, setTab] = useState<Tab>("agenda");
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [toast, setToast] = useState<string>("");
  const [photoUrl, setPhotoUrl] = useState<string>("");
  const toastTimer = useRef<number | undefined>(undefined);

  const showToast = (msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 3600);
  };
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["state"] });

  const urlParams = useMemo(() => {
    const p = new URLSearchParams(window.location.search);
    const get = (k: string) => (p.get(k) ?? "").trim();
    return {
      ownerName: get("nome"), spaceName: get("espaco"), city: get("cidade"),
      instagram: get("instagram"), whatsapp: get("whatsapp"), theme: get("cor"),
    };
  }, []);

  const data = state.data;
  const settings: Settings | null = data
    ? {
        ...data.settings,
        ...(urlParams.ownerName ? { ownerName: urlParams.ownerName } : {}),
        ...(urlParams.spaceName ? { spaceName: urlParams.spaceName } : {}),
        ...(urlParams.city ? { city: urlParams.city } : {}),
        ...(urlParams.instagram ? { instagram: urlParams.instagram } : {}),
        ...(urlParams.whatsapp ? { whatsapp: urlParams.whatsapp } : {}),
        ...(urlParams.theme && THEMES[urlParams.theme] ? { theme: urlParams.theme } : {}),
      }
    : null;
  const theme = (settings && THEMES[settings.theme]) || THEMES.framboesa!;
  const today = data?.today ?? toKey(new Date());
  const date = selectedDate ?? today;

  const seedMutation = useMutation({
    mutationFn: () => api.seedDemo({}),
    onSuccess: () => { invalidate(); showToast("Dados de demonstração carregados."); },
    onError: () => showToast("Não consegui carregar a demonstração. Tente de novo."),
  });

  const tabs: Array<{ id: Tab; label: string; icon: ReactNode }> = [
    { id: "agenda", label: "Agenda", icon: <CalendarDays size={21} /> },
    { id: "clientes", label: "Clientes", icon: <Users size={21} /> },
    { id: "servicos", label: "Serviços", icon: <Sparkles size={21} /> },
    { id: "financeiro", label: "Financeiro", icon: <Wallet size={21} /> },
    { id: "personalizar", label: "Personalizar", icon: <Palette size={21} /> },
  ];

  return (
    <div
      className="min-h-screen bg-[var(--bg)] text-[var(--text)]"
      style={{ "--accent": theme.accent, "--accent-soft": theme.soft } as CSSProperties}
    >
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <div className="mx-auto w-full max-w-5xl px-4 pb-32">
        <header className="flex flex-wrap items-center gap-3 pt-5 pb-4">
          {photoUrl ? (
            <img src={photoUrl} alt="Foto do espaço" className="h-14 w-14 shrink-0 rounded-full border-2 border-[var(--accent-soft)] object-cover" />
          ) : (
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] font-display text-2xl font-bold text-white" aria-hidden="true">
              {(settings?.spaceName || settings?.ownerName || "M").charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-2xl font-bold leading-tight break-words sm:text-3xl">
              {settings?.spaceName || "Agenda da Manicure"}
            </h1>
            <p className="text-sm text-[var(--dim)] break-words">
              {[settings?.ownerName ? `com ${settings.ownerName}` : "", settings?.city ?? "", settings?.instagram ?? ""].filter(Boolean).join(" · ") || "Sua agenda, clientes e financeiro em um só lugar"}
            </p>
          </div>
          <span className="shrink-0 rounded-full bg-[var(--accent-soft)] px-3 py-1.5 text-xs font-bold text-[var(--accent)]">
            Demonstração
          </span>
        </header>
        <p className="-mt-2 mb-4 text-xs text-[var(--dim)]">Dados fictícios para você testar — pode lançar, editar e excluir à vontade. Tudo fica salvo.</p>

        {state.isPending ? (
          <p className="py-16 text-center text-[var(--dim)]">Carregando sua agenda…</p>
        ) : state.error || !data || !settings ? (
          <EmptyState
            title="Não consegui carregar a agenda"
            hint="Verifique a conexão e tente novamente."
            action={<button type="button" className={btnPrimary} onClick={() => state.refetch()}>Tentar de novo</button>}
          />
        ) : data.clients.length === 0 && data.services.length === 0 ? (
          <EmptyState
            title="Agenda vazia por aqui"
            hint="Carregue os dados fictícios da demonstração para ver clientes, horários e financeiro funcionando — ou comece cadastrando suas clientes e serviços nas abas abaixo."
            action={
              <button type="button" className={btnPrimary} disabled={seedMutation.isPending} onClick={() => seedMutation.mutate()}>
                {seedMutation.isPending ? "Carregando…" : "Carregar dados de demonstração"}
              </button>
            }
          />
        ) : (
          <>
            {tab === "agenda" && (
              <AgendaTab data={data} settings={settings} date={date} today={today} setDate={setSelectedDate} toast={showToast} invalidate={invalidate} goClients={() => setTab("clientes")} />
            )}
            {tab === "clientes" && (
              <ClientsTab data={data} settings={settings} today={today} toast={showToast} invalidate={invalidate} />
            )}
            {tab === "servicos" && (
              <ServicesTab data={data} toast={showToast} invalidate={invalidate} />
            )}
            {tab === "financeiro" && (
              <FinanceTab data={data} today={today} toast={showToast} invalidate={invalidate} />
            )}
            {tab === "personalizar" && (
              <PersonalizeTab
                key={JSON.stringify(settings)}
                settings={settings}
                photoUrl={photoUrl}
                setPhotoUrl={setPhotoUrl}
                toast={showToast}
                invalidate={invalidate}
              />
            )}
          </>
        )}
      </div>

      <nav aria-label="Navegação principal" className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur">
        <div className="mx-auto grid w-full max-w-5xl grid-cols-5 px-1 pb-safe">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-label={t.label}
              aria-current={tab === t.id ? "page" : undefined}
              onClick={() => setTab(t.id)}
              className={`flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-2 text-[11px] font-semibold ${tab === t.id ? "text-[var(--accent)]" : "text-[var(--dim)]"}`}
            >
              {t.icon}
              <span className="leading-none">{t.label}</span>
              {tab === t.id ? <span className="mt-0.5 h-1 w-6 rounded-full bg-[var(--accent)]" /> : <span className="mt-0.5 h-1 w-6" />}
            </button>
          ))}
        </div>
      </nav>

      {toast ? (
        <div role="status" className="fixed inset-x-4 bottom-24 z-[60] mx-auto max-w-md rounded-2xl bg-[var(--text)] px-4 py-3 text-center text-sm font-medium text-[var(--bg)] shadow-lg">
          {toast}
        </div>
      ) : null}
    </div>
  );
}

type TabProps = {
  data: State;
  settings: Settings;
  toast: (msg: string) => void;
  invalidate: () => void;
};

function useAction<TArgs, TResult>(
  fn: (args: TArgs) => Promise<TResult>,
  opts: { toast: (m: string) => void; invalidate: () => void; success?: string; onSuccess?: (r: TResult) => void },
) {
  return useMutation({
    mutationFn: fn,
    onSuccess: (r) => {
      opts.invalidate();
      if (opts.success) opts.toast(opts.success);
      opts.onSuccess?.(r);
    },
    onError: (e) => opts.toast(e instanceof Error ? e.message : "Algo deu errado. Tente de novo."),
  });
}

function ConfirmSheet({ title, body, confirmLabel, onCancel, onConfirm, pending }: {
  title: string; body: string; confirmLabel: string;
  onCancel: () => void; onConfirm: () => void; pending?: boolean;
}) {
  return (
    <Sheet title={title} onClose={onCancel}>
      <p className="text-[var(--dim)]">{body}</p>
      <div className="mt-5 flex flex-col gap-2 sm:flex-row">
        <button type="button" className={`${btnGhost} flex-1`} onClick={onCancel}>Voltar</button>
        <button type="button" className="inline-flex min-h-11 flex-1 items-center justify-center rounded-full bg-red-600 px-5 py-2.5 font-semibold text-white disabled:opacity-50" disabled={pending} onClick={onConfirm}>
          {pending ? "Aguarde…" : confirmLabel}
        </button>
      </div>
    </Sheet>
  );
}

/* ---------------- Agenda ---------------- */

type ApptFormState = {
  id?: number; clientId: number; serviceId: number; date: string; time: string;
  durationMin: string; price: string; paymentMethod: Payment; status: Status; notes: string;
};

function AgendaTab({ data, settings, date, today, setDate, toast, invalidate, goClients }: TabProps & {
  date: string; today: string; setDate: (d: string) => void; goClients: () => void;
}) {
  const [form, setForm] = useState<ApptFormState | null>(null);
  const [msgAppt, setMsgAppt] = useState<Appointment | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Appointment | null>(null);

  const clientName = (id: number) => data.clients.find((c) => c.id === id)?.name ?? "Cliente removida";
  const serviceName = (id: number) => data.services.find((s) => s.id === id)?.name ?? "Serviço removido";

  const dayAppts = data.appointments.filter((a) => a.date === date).sort((a, b) => a.time.localeCompare(b.time));
  const activeDay = dayAppts.filter(isActive);
  const previsto = activeDay.reduce((s, a) => s + a.priceCents, 0);
  const recebido = dayAppts.filter((a) => a.status === "concluido").reduce((s, a) => s + a.priceCents, 0);

  const weekStart = mondayOf(date);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  const freeSlots = useMemo(() => {
    const busy = activeDay
      .map((a) => ({ start: toMinutes(a.time), end: toMinutes(a.time) + a.durationMin }))
      .sort((x, y) => x.start - y.start);
    const slots: Array<{ start: number; end: number }> = [];
    let cursor = 8 * 60;
    for (const b of busy) {
      if (b.start - cursor >= 30) slots.push({ start: cursor, end: b.start });
      cursor = Math.max(cursor, b.end);
    }
    if (19 * 60 - cursor >= 30) slots.push({ start: cursor, end: 19 * 60 });
    return slots;
  }, [activeDay]);

  const statusMutation = useAction(
    (args: { id: number; status: Status }) => api.setAppointmentStatus(args),
    { toast, invalidate, success: "Status atualizado." },
  );
  const deleteMutation = useAction(
    (id: number) => api.deleteAppointment({ id }),
    { toast, invalidate, success: "Atendimento excluído.", onSuccess: () => setConfirmDelete(null) },
  );

  const openNew = (time = "09:00") => {
    const firstClient = data.clients[0];
    const firstService = data.services.find((s) => s.active) ?? data.services[0];
    if (!firstClient || !firstService) {
      toast("Cadastre pelo menos uma cliente e um serviço antes de agendar.");
      return;
    }
    setForm({
      clientId: firstClient.id, serviceId: firstService.id, date, time,
      durationMin: String(firstService.durationMin), price: centsToInput(firstService.priceCents),
      paymentMethod: "pix", status: "confirmado", notes: "",
    });
  };
  const openEdit = (a: Appointment) => setForm({
    id: a.id, clientId: a.clientId, serviceId: a.serviceId, date: a.date, time: a.time,
    durationMin: String(a.durationMin), price: centsToInput(a.priceCents),
    paymentMethod: a.paymentMethod, status: a.status, notes: a.notes,
  });

  return (
    <section aria-label="Agenda">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1">
          <button type="button" aria-label="Dia anterior" className={btnGhost} onClick={() => setDate(addDays(date, -1))}><ChevronLeft size={18} /></button>
          <button type="button" className={btnGhost} onClick={() => setDate(today)}>Hoje</button>
          <button type="button" aria-label="Próximo dia" className={btnGhost} onClick={() => setDate(addDays(date, 1))}><ChevronRight size={18} /></button>
        </div>
        <label className="sr-only" htmlFor="agenda-date">Escolher data</label>
        <input id="agenda-date" type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[var(--text)]" />
        <button type="button" className={`${btnPrimary} ml-auto`} onClick={() => openNew()}>
          <Plus size={18} /> Novo horário
        </button>
      </div>

      <h2 className="font-display mt-5 text-3xl font-bold">{date === today ? "Hoje" : fmtDateLong(date)}</h2>
      <p className="text-sm text-[var(--dim)]">{date === today ? fmtDateLong(date) : fmtDateShort(date)} · {activeDay.length} atendimento{activeDay.length === 1 ? "" : "s"}</p>

      <div className="mt-4 grid grid-cols-1 gap-2 min-[520px]:grid-cols-3 sm:gap-3">
        <div className={cardCls}>
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--dim)]">Previsto</p>
          <p className="font-display mt-1 whitespace-nowrap text-2xl font-bold">{brl(previsto)}</p>
        </div>
        <div className={cardCls}>
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--dim)]">Recebido</p>
          <p className="font-display mt-1 whitespace-nowrap text-2xl font-bold text-[var(--sage)]">{brl(recebido)}</p>
        </div>
        <div className={cardCls}>
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--dim)]">A receber</p>
          <p className="font-display mt-1 whitespace-nowrap text-2xl font-bold text-[var(--gold)]">{brl(Math.max(0, previsto - recebido))}</p>
        </div>
      </div>

      <div className="mt-5" aria-label="Visão da semana">
        <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-[var(--dim)]">Semana</h3>
        <div className="grid grid-cols-7 gap-1.5">
          {weekDays.map((d) => {
            const count = data.appointments.filter((a) => a.date === d && isActive(a)).length;
            const dow = new Date(`${d}T12:00:00`).toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "");
            const selected = d === date;
            return (
              <button
                key={d} type="button" onClick={() => setDate(d)}
                aria-label={`${fmtDateLong(d)}: ${count} atendimentos`}
                className={`flex min-h-16 flex-col items-center justify-center rounded-2xl border px-1 py-2 ${selected ? "border-[var(--accent)] bg-[var(--accent)] text-white" : "border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"}`}
              >
                <span className={`text-[11px] font-semibold capitalize ${selected ? "text-white/85" : "text-[var(--dim)]"}`}>{dow}</span>
                <span className="font-display text-lg font-bold leading-tight">{d.slice(8)}</span>
                <span className={`text-[11px] ${selected ? "text-white/85" : "text-[var(--dim)]"}`}>{count > 0 ? `${count} hor.` : "livre"}</span>
              </button>
            );
          })}
        </div>
      </div>

      <h3 className="mb-2 mt-6 text-sm font-bold uppercase tracking-wide text-[var(--dim)]">Horários do dia</h3>
      {dayAppts.length === 0 ? (
        <EmptyState
          title="Nenhum atendimento neste dia"
          hint="O dia está livre das 8h às 19h. Toque em um horário livre abaixo para fazer um encaixe rápido, ou cadastre uma cliente nova."
          action={<button type="button" className={btnSoft} onClick={goClients}><UserPlus size={16} /> Ver clientes</button>}
        />
      ) : (
        <ul className="space-y-3">
          {dayAppts.map((a) => (
            <li key={a.id} className={`${cardCls} ${a.status === "cancelado" || a.status === "faltou" ? "opacity-60" : ""}`}>
              <div className="flex items-start gap-3">
                <div className="shrink-0 rounded-2xl bg-[var(--accent-soft)] px-3 py-2 text-center">
                  <p className="font-display text-lg font-bold leading-none text-[var(--accent)]">{a.time}</p>
                  <p className="mt-1 text-[11px] font-medium text-[var(--dim)]">até {minutesToTime(toMinutes(a.time) + a.durationMin)}</p>
                </div>
                <div className="min-w-0 flex-1">
                  <p className={`truncate text-lg font-bold ${a.status === "cancelado" ? "line-through" : ""}`}>{clientName(a.clientId)}</p>
                  <p className="text-sm text-[var(--dim)]">{serviceName(a.serviceId)} · {a.durationMin} min</p>
                  <p className="mt-0.5 text-sm"><span className="font-bold">{brl(a.priceCents)}</span> <span className="text-[var(--dim)]">via {PAYMENT_LABEL[a.paymentMethod]}</span></p>
                  {a.notes ? <p className="mt-1 text-sm text-[var(--dim)]">{a.notes}</p> : null}
                </div>
                <span className="shrink-0 rounded-full px-2.5 py-1 text-xs font-bold" style={{ color: STATUS_META[a.status].color, background: "var(--surface-alt)" }}>
                  {STATUS_META[a.status].label}
                </span>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {a.status !== "concluido" && isActive(a) ? (
                  <button type="button" className={btnSoft} disabled={statusMutation.isPending} onClick={() => statusMutation.mutate({ id: a.id, status: "concluido" })}>
                    <Check size={15} /> Concluir
                  </button>
                ) : null}
                {a.status === "pendente" ? (
                  <button type="button" className={btnSoft} disabled={statusMutation.isPending} onClick={() => statusMutation.mutate({ id: a.id, status: "confirmado" })}>
                    Confirmar
                  </button>
                ) : null}
                <button type="button" className={btnGhost} onClick={() => setMsgAppt(a)}>
                  <MessageCircle size={15} /> Mensagens
                </button>
                <button type="button" className={btnGhost} onClick={() => openEdit(a)}>
                  <Pencil size={15} /> Editar / remarcar
                </button>
                {isActive(a) ? (
                  <button type="button" className={btnGhost} disabled={statusMutation.isPending} onClick={() => statusMutation.mutate({ id: a.id, status: "cancelado" })}>
                    Cancelar
                  </button>
                ) : null}
                <button type="button" aria-label={`Excluir atendimento de ${clientName(a.clientId)}`} className={btnGhost} onClick={() => setConfirmDelete(a)}>
                  <Trash2 size={15} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <h3 className="mb-2 mt-6 flex items-center gap-1.5 text-sm font-bold uppercase tracking-wide text-[var(--dim)]">
        <Clock size={15} /> Horários livres (8h–19h)
      </h3>
      {freeSlots.length === 0 ? (
        <p className="rounded-2xl bg-[var(--surface-alt)] px-4 py-3 text-sm text-[var(--dim)]">Dia lotado — nenhum encaixe de 30 minutos ou mais.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {freeSlots.map((s) => (
            <button
              key={s.start} type="button" className={btnSoft}
              aria-label={`Encaixe rápido às ${minutesToTime(s.start)}`}
              onClick={() => openNew(minutesToTime(s.start))}
            >
              <Plus size={15} /> {minutesToTime(s.start)}–{minutesToTime(s.end)}
            </button>
          ))}
        </div>
      )}
      <p className="mt-2 text-xs text-[var(--dim)]">Toque em um horário livre para encaixar uma cliente rapidinho.</p>

      {form ? (
        <AppointmentForm
          data={data} initial={form} toast={toast} invalidate={invalidate}
          onClose={() => setForm(null)}
        />
      ) : null}
      {msgAppt ? (
        <MessagesSheet data={data} settings={settings} appointment={msgAppt} today={today} toast={toast} onClose={() => setMsgAppt(null)} />
      ) : null}
      {confirmDelete ? (
        <ConfirmSheet
          title="Excluir atendimento?"
          body={`O horário de ${clientName(confirmDelete.clientId)} (${serviceName(confirmDelete.serviceId)}, ${fmtDateShort(confirmDelete.date)} às ${confirmDelete.time}) será apagado de vez. Se a cliente só desmarcou, prefira “Cancelar”.`}
          confirmLabel="Excluir"
          pending={deleteMutation.isPending}
          onCancel={() => setConfirmDelete(null)}
          onConfirm={() => deleteMutation.mutate(confirmDelete.id)}
        />
      ) : null}
    </section>
  );
}

function AppointmentForm({ data, initial, toast, invalidate, onClose }: {
  data: State; initial: ApptFormState; toast: (m: string) => void; invalidate: () => void; onClose: () => void;
}) {
  const [form, setForm] = useState<ApptFormState>(initial);
  const [error, setError] = useState("");
  const set = (patch: Partial<ApptFormState>) => setForm((f) => ({ ...f, ...patch }));

  const conflict = useMemo(() => {
    if (form.status === "cancelado" || form.status === "faltou") return "";
    const start = toMinutes(form.time || "00:00");
    const end = start + (Number(form.durationMin) || 0);
    const other = data.appointments.find((a) =>
      a.date === form.date && a.id !== form.id && isActive(a) &&
      start < toMinutes(a.time) + a.durationMin && toMinutes(a.time) < end);
    if (!other) return "";
    const name = data.clients.find((c) => c.id === other.clientId)?.name ?? "outra cliente";
    return `Conflito de horário: ${name} já está agendada das ${other.time} às ${minutesToTime(toMinutes(other.time) + other.durationMin)} nesse dia.`;
  }, [data, form]);

  const save = useMutation({
    mutationFn: () => api.saveAppointment({
      id: form.id, clientId: form.clientId, serviceId: form.serviceId, date: form.date,
      time: form.time, durationMin: Number(form.durationMin), priceCents: parseMoney(form.price),
      paymentMethod: form.paymentMethod, status: form.status, notes: form.notes,
    }),
    onSuccess: (r) => {
      if (!r.ok) { setError(r.conflict ?? "Conflito de horário."); return; }
      invalidate();
      toast(form.id ? "Atendimento atualizado." : "Horário agendado. Não esqueça de mandar a confirmação!");
      onClose();
    },
    onError: (e) => setError(e instanceof Error ? e.message : "Não consegui salvar. Confira os campos."),
  });

  const submit = () => {
    if (!form.date || !form.time) { setError("Informe a data e a hora do atendimento."); return; }
    if (!Number.isFinite(parseMoney(form.price)) || parseMoney(form.price) < 0) { setError("Informe um preço válido, por exemplo 65,00."); return; }
    if (!Number(form.durationMin) || Number(form.durationMin) < 5) { setError("A duração precisa ser de pelo menos 5 minutos."); return; }
    if (conflict) { setError(conflict); return; }
    setError("");
    save.mutate();
  };

  const serviceOptions = data.services.filter((s) => s.active || s.id === form.serviceId);

  return (
    <Sheet title={form.id ? "Editar / remarcar atendimento" : "Novo atendimento"} onClose={onClose}>
      <div className="space-y-4">
        <Field label="Cliente">
          <select aria-label="Cliente" className={inputCls} value={form.clientId} onChange={(e) => set({ clientId: Number(e.target.value) })}>
            {data.clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="Serviço">
          <select
            aria-label="Serviço" className={inputCls} value={form.serviceId}
            onChange={(e) => {
              const svc = data.services.find((s) => s.id === Number(e.target.value));
              set({
                serviceId: Number(e.target.value),
                ...(svc ? { durationMin: String(svc.durationMin), price: centsToInput(svc.priceCents) } : {}),
              });
            }}
          >
            {serviceOptions.map((s) => <option key={s.id} value={s.id}>{s.name} — {brl(s.priceCents)}</option>)}
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Data">
            <input aria-label="Data" type="date" className={inputCls} value={form.date} onChange={(e) => set({ date: e.target.value })} />
          </Field>
          <Field label="Hora">
            <input aria-label="Hora" type="time" className={inputCls} value={form.time} onChange={(e) => set({ time: e.target.value })} />
          </Field>
          <Field label="Duração (min)">
            <input aria-label="Duração em minutos" {...FIELDS.saveAppointment.durationMin} type="number" className={inputCls} value={form.durationMin} onChange={(e) => set({ durationMin: e.target.value })} />
          </Field>
          <Field label="Preço (R$)">
            <input aria-label="Preço em reais" inputMode="decimal" className={inputCls} value={form.price} onChange={(e) => set({ price: e.target.value })} placeholder="65,00" />
          </Field>
          <Field label="Forma de pagamento">
            <select aria-label="Forma de pagamento" className={inputCls} value={form.paymentMethod} onChange={(e) => set({ paymentMethod: e.target.value as Payment })}>
              <option value="pix">Pix</option>
              <option value="cartao">Cartão</option>
              <option value="dinheiro">Dinheiro</option>
              <option value="pacote">Pacote (sessão)</option>
            </select>
          </Field>
          <Field label="Status">
            <select aria-label="Status" className={inputCls} value={form.status} onChange={(e) => set({ status: e.target.value as Status })}>
              <option value="confirmado">Confirmado</option>
              <option value="pendente">Pendente</option>
              <option value="concluido">Concluído</option>
              <option value="cancelado">Cancelado</option>
              <option value="faltou">Faltou</option>
            </select>
          </Field>
        </div>
        <Field label="Observação (opcional)">
          <input aria-label="Observação" {...FIELDS.saveAppointment.notes} className={inputCls} value={form.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="Ex.: trazer o esmalte vinho que ela gosta" />
        </Field>
        {conflict ? (
          <p role="alert" className="flex items-start gap-2 rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
            <AlertTriangle size={17} className="mt-0.5 shrink-0" /> {conflict} Escolha outro horário para salvar.
          </p>
        ) : null}
        {error && error !== conflict ? <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p> : null}
        <button type="button" className={`${btnPrimary} w-full`} disabled={save.isPending} onClick={submit}>
          {save.isPending ? "Salvando…" : form.id ? "Salvar alterações" : "Agendar horário"}
        </button>
      </div>
    </Sheet>
  );
}

function buildMessages(data: State, settings: Settings, a: Appointment, today: string) {
  const client = data.clients.find((c) => c.id === a.clientId);
  const service = data.services.find((s) => s.id === a.serviceId);
  const nome = client ? firstName(client.name) : "querida";
  const servico = service?.name ?? "seu atendimento";
  const espaco = settings.spaceName || "meu espaço";
  const dataLonga = fmtDateLong(a.date).toLowerCase();
  const amanha = a.date === addDays(today, 1);
  const lastDone = data.appointments
    .filter((x) => x.clientId === a.clientId && x.status === "concluido" && x.date < today)
    .sort((x, y) => y.date.localeCompare(x.date))[0];
  const dias = lastDone ? diffDays(lastDone.date, today) : 21;
  return [
    {
      id: "confirmacao", label: "Confirmação do agendamento",
      text: `Oi, ${nome}! 💅 Seu horário está confirmado: ${servico.toLowerCase()} ${dataLonga} às ${a.time}, aqui no ${espaco}. Se acontecer algum imprevisto, me avisa por aqui com antecedência, tá? Te espero!`,
    },
    {
      id: "lembrete", label: "Lembrete (dia anterior)",
      text: `Oi, ${nome}! Passando para lembrar do seu horário ${amanha ? `amanhã, ${dataLonga}` : dataLonga}, às ${a.time} (${servico.toLowerCase()}) aqui no ${espaco}. Pode confirmar para mim? 💖`,
    },
    {
      id: "retorno", label: "Retorno / manutenção",
      text: `Oi, ${nome}! Já faz ${dias} dias desde o seu último atendimento e suas unhas devem estar pedindo manutenção 💅 Que tal agendar seu retorno essa semana? Tenho alguns horários livres — me fala o melhor dia para você que eu reservo.`,
    },
    {
      id: "agradecimento", label: "Agradecimento pós-atendimento",
      text: `Oi, ${nome}! Obrigada pela visita de hoje 💖 Espero que você tenha amado suas unhas! Para manter o resultado, evite usar as unhas como ferramenta e hidrate as cutículas. Qualquer dúvida, me chama por aqui. Até a próxima!`,
    },
  ];
}

function MessagesSheet({ data, settings, appointment, today, toast, onClose }: {
  data: State; settings: Settings; appointment: Appointment; today: string;
  toast: (m: string) => void; onClose: () => void;
}) {
  const client = data.clients.find((c) => c.id === appointment.clientId);
  const digits = (client?.whatsapp ?? "").replace(/\D/g, "");
  const messages = buildMessages(data, settings, appointment, today);
  const copy = async (text: string, label: string) => {
    toast((await copyText(text)) ? `${label} copiada — é só colar no WhatsApp.` : "Não consegui copiar. Selecione o texto e copie manualmente.");
  };
  return (
    <Sheet title={`Mensagens para ${client ? firstName(client.name) : "a cliente"}`} onClose={onClose}>
      <p className="mb-4 text-sm text-[var(--dim)]">Textos prontos, já com nome, serviço, data e hora. Copie e cole no WhatsApp{digits.length >= 10 ? " ou abra a conversa direto" : ""}.</p>
      <div className="space-y-3">
        {messages.map((m) => (
          <div key={m.id} className={cardCls}>
            <p className="text-sm font-bold">{m.label}</p>
            <p className="mt-1.5 whitespace-pre-wrap text-sm text-[var(--dim)]">{m.text}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <button type="button" className={btnSoft} aria-label={`Copiar mensagem: ${m.label}`} onClick={() => copy(m.text, m.label)}>
                <Copy size={15} /> Copiar
              </button>
              {digits.length >= 10 ? (
                <a
                  className={btnGhost}
                  href={`https://wa.me/${digits.startsWith("55") ? digits : `55${digits}`}?text=${encodeURIComponent(m.text)}`}
                  target="_blank" rel="noreferrer"
                  aria-label={`Enviar no WhatsApp: ${m.label}`}
                >
                  <Send size={15} /> WhatsApp
                </a>
              ) : null}
            </div>
          </div>
        ))}
      </div>
    </Sheet>
  );
}

/* ---------------- Clientes ---------------- */

type ClientFormState = {
  id?: number; name: string; whatsapp: string; birthday: string;
  nailFormat: string; favoriteColors: string; allergy: string; notes: string;
};

function clientStats(data: State, clientId: number, today: string) {
  const history = data.appointments
    .filter((a) => a.clientId === clientId)
    .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));
  const done = history.filter((a) => a.status === "concluido");
  const lastDone = done.find((a) => a.date <= today);
  const hasFuture = history.some((a) => a.date >= today && isActive(a));
  return {
    history,
    visits: done.length,
    totalSpent: done.reduce((s, a) => s + a.priceCents, 0),
    lastDate: lastDone?.date ?? "",
    daysSince: lastDone ? diffDays(lastDone.date, today) : null,
    hasFuture,
  };
}

function ClientsTab({ data, settings, today, toast, invalidate }: TabProps & { today: string }) {
  const [search, setSearch] = useState("");
  const [form, setForm] = useState<ClientFormState | null>(null);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Client | null>(null);

  const deleteMutation = useAction(
    (id: number) => api.deleteClient({ id }),
    { toast, invalidate, success: "Cliente excluída.", onSuccess: () => setConfirmDelete(null) },
  );

  const withStats = data.clients.map((c) => ({ client: c, stats: clientStats(data, c.id, today) }));
  const retorno = withStats
    .filter(({ stats }) => stats.daysSince !== null && stats.daysSince > 15 && !stats.hasFuture)
    .sort((a, b) => (b.stats.daysSince ?? 0) - (a.stats.daysSince ?? 0));
  const month = today.slice(5, 7);
  const aniversariantes = data.clients
    .filter((c) => c.birthday.slice(5, 7) === month)
    .sort((a, b) => a.birthday.slice(8).localeCompare(b.birthday.slice(8)));
  const filtered = withStats.filter(({ client }) =>
    client.name.toLowerCase().includes(search.trim().toLowerCase()));

  const copyReturn = async (c: Client, days: number) => {
    const espaco = settings.spaceName || "meu espaço";
    const text = `Oi, ${firstName(c.name)}! Já faz ${days} dias desde o seu último atendimento aqui no ${espaco} e suas unhas devem estar pedindo manutenção 💅 Que tal agendar seu retorno essa semana? Tenho alguns horários livres — me fala o melhor dia para você que eu reservo.`;
    toast((await copyText(text)) ? `Mensagem de retorno para ${firstName(c.name)} copiada.` : "Não consegui copiar a mensagem.");
  };
  const copyBirthday = async (c: Client) => {
    const espaco = settings.spaceName || "meu espaço";
    const text = `Oi, ${firstName(c.name)}! 🎂 Esse mês é o seu aniversário e eu queria te desejar tudo de melhor! Para comemorar, que tal deixar as unhas lindas para a data? Me chama que eu reservo um horário especial para você aqui no ${espaco} 💖`;
    toast((await copyText(text)) ? `Mensagem de aniversário para ${firstName(c.name)} copiada.` : "Não consegui copiar a mensagem.");
  };

  return (
    <section aria-label="Clientes">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-display text-3xl font-bold">Clientes</h2>
        <span className="rounded-full bg-[var(--accent-soft)] px-3 py-1 text-sm font-bold text-[var(--accent)]">{data.clients.length}</span>
        <button
          type="button" className={`${btnPrimary} ml-auto`}
          onClick={() => setForm({ name: "", whatsapp: "", birthday: "", nailFormat: "", favoriteColors: "", allergy: "", notes: "" })}
        >
          <UserPlus size={18} /> Nova cliente
        </button>
      </div>

      <div className="relative mt-4">
        <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--dim)]" />
        <input
          aria-label="Buscar cliente pelo nome" className={`${inputCls} rounded-full pl-10`}
          placeholder="Buscar cliente pelo nome…" value={search} onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {retorno.length > 0 ? (
        <div className="mt-6">
          <h3 className="mb-2 flex items-center gap-1.5 text-sm font-bold uppercase tracking-wide text-[var(--dim)]">
            <RotateCcw size={15} /> Para retorno — passaram de 15 dias sem voltar
          </h3>
          <ul className="space-y-2">
            {retorno.map(({ client, stats }) => (
              <li key={client.id} className={`${cardCls} flex flex-wrap items-center gap-3`}>
                <div className="min-w-0 flex-1">
                  <p className="font-bold">{client.name}</p>
                  <p className="text-sm text-[var(--dim)]">
                    Último atendimento há {stats.daysSince} dias ({fmtDateShort(stats.lastDate)})
                    {stats.daysSince !== null && stats.daysSince > 21 ? " — passou de 21 dias, vale chamar hoje!" : ""}
                  </p>
                </div>
                <span className="rounded-full px-2.5 py-1 text-xs font-bold" style={{ color: (stats.daysSince ?? 0) > 21 ? "#dc2626" : "var(--gold)", background: "var(--surface-alt)" }}>
                  {stats.daysSince} dias
                </span>
                <button type="button" className={btnSoft} aria-label={`Copiar mensagem de retorno para ${client.name}`} onClick={() => copyReturn(client, stats.daysSince ?? 0)}>
                  <MessageCircle size={15} /> Chamar no WhatsApp
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {aniversariantes.length > 0 ? (
        <div className="mt-6">
          <h3 className="mb-2 flex items-center gap-1.5 text-sm font-bold uppercase tracking-wide text-[var(--dim)]">
            <Cake size={15} /> Aniversariantes do mês
          </h3>
          <div className="flex flex-wrap gap-2">
            {aniversariantes.map((c) => (
              <button key={c.id} type="button" className={btnGhost} aria-label={`Copiar mensagem de aniversário para ${c.name}`} onClick={() => copyBirthday(c)}>
                <Gift size={15} className="text-[var(--accent)]" /> {c.name} · dia {c.birthday.slice(8)}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-[var(--dim)]">Toque em um nome para copiar uma mensagem de aniversário pronta.</p>
        </div>
      ) : null}

      <h3 className="mb-2 mt-6 text-sm font-bold uppercase tracking-wide text-[var(--dim)]">Todas as clientes</h3>
      {filtered.length === 0 ? (
        <EmptyState
          title={search ? "Nenhuma cliente com esse nome" : "Nenhuma cliente cadastrada"}
          hint={search ? "Confira a escrita ou limpe a busca para ver todo mundo." : "Cadastre a primeira cliente com WhatsApp e preferências para agilizar os próximos agendamentos."}
          action={search
            ? <button type="button" className={btnSoft} onClick={() => setSearch("")}>Limpar busca</button>
            : <button type="button" className={btnPrimary} onClick={() => setForm({ name: "", whatsapp: "", birthday: "", nailFormat: "", favoriteColors: "", allergy: "", notes: "" })}>Cadastrar cliente</button>}
        />
      ) : (
        <ul className="space-y-3">
          {filtered.map(({ client, stats }) => {
            const open = detailId === client.id;
            const pkgs = data.packages.filter((p) => p.clientId === client.id);
            return (
              <li key={client.id} className={cardCls}>
                <div className="flex items-start gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] font-display text-lg font-bold text-[var(--accent)]" aria-hidden="true">
                    {client.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-lg font-bold">{client.name}</p>
                    <p className="text-sm text-[var(--dim)]">
                      {client.whatsapp || "Sem WhatsApp"} · {stats.visits} atendimento{stats.visits === 1 ? "" : "s"} · {brl(stats.totalSpent)} no total
                    </p>
                    <p className="text-sm text-[var(--dim)]">
                      {stats.lastDate ? `Última visita em ${fmtDateShort(stats.lastDate)} (há ${stats.daysSince} dias)` : "Ainda não veio"}
                      {stats.hasFuture ? " · tem horário marcado" : ""}
                    </p>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <button type="button" className={btnSoft} aria-expanded={open} onClick={() => setDetailId(open ? null : client.id)}>
                    {open ? "Fechar ficha" : "Ver ficha e histórico"}
                  </button>
                  <button
                    type="button" className={btnGhost}
                    onClick={() => setForm({
                      id: client.id, name: client.name, whatsapp: client.whatsapp, birthday: client.birthday,
                      nailFormat: client.nailFormat, favoriteColors: client.favoriteColors,
                      allergy: client.allergy, notes: client.notes,
                    })}
                  >
                    <Pencil size={15} /> Editar
                  </button>
                  <button type="button" aria-label={`Excluir ${client.name}`} className={btnGhost} onClick={() => setConfirmDelete(client)}>
                    <Trash2 size={15} />
                  </button>
                </div>
                {open ? (
                  <div className="mt-4 space-y-3 border-t border-[var(--border)] pt-4">
                    <dl className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
                      <div><dt className="font-bold">Aniversário</dt><dd className="text-[var(--dim)]">{client.birthday ? fmtDateLong(client.birthday) : "Não informado"}</dd></div>
                      <div><dt className="font-bold">Formato preferido</dt><dd className="text-[var(--dim)]">{client.nailFormat || "Não informado"}</dd></div>
                      <div><dt className="font-bold">Cores que ama</dt><dd className="text-[var(--dim)]">{client.favoriteColors || "Não informado"}</dd></div>
                      <div><dt className="font-bold">Observações</dt><dd className="text-[var(--dim)]">{client.notes || "Nenhuma"}</dd></div>
                    </dl>
                    {client.allergy ? (
                      <p className="flex items-start gap-2 rounded-2xl bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800">
                        <AlertTriangle size={17} className="mt-0.5 shrink-0" /> Alergia / cuidado: {client.allergy}
                      </p>
                    ) : null}
                    {pkgs.length > 0 ? (
                      <div>
                        <p className="text-sm font-bold">Pacotes dela</p>
                        <ul className="mt-1 space-y-1 text-sm text-[var(--dim)]">
                          {pkgs.map((p) => (
                            <li key={p.id}>{p.serviceName}: {p.totalSessions - p.usedSessions} de {p.totalSessions} sessões restantes</li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                    <div>
                      <p className="text-sm font-bold">Histórico de atendimentos</p>
                      {stats.history.length === 0 ? (
                        <p className="mt-1 text-sm text-[var(--dim)]">Nenhum atendimento ainda. Agende o primeiro na aba Agenda.</p>
                      ) : (
                        <ul className="mt-1.5 space-y-1.5">
                          {stats.history.slice(0, 8).map((a) => (
                            <li key={a.id} className="flex flex-wrap items-center gap-x-2 text-sm">
                              <span className="font-semibold">{fmtDateShort(a.date)} às {a.time}</span>
                              <span className="text-[var(--dim)]">{data.services.find((s) => s.id === a.serviceId)?.name ?? "Serviço"}</span>
                              <span className="text-[var(--dim)]">· {brl(a.priceCents)}</span>
                              <span className="rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ color: STATUS_META[a.status].color, background: "var(--surface-alt)" }}>
                                {STATUS_META[a.status].label}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      {form ? (
        <ClientForm initial={form} toast={toast} invalidate={invalidate} onClose={() => setForm(null)} />
      ) : null}
      {confirmDelete ? (
        <ConfirmSheet
          title="Excluir cliente?"
          body={`${confirmDelete.name} e os pacotes dela serão apagados. Os atendimentos antigos continuam no financeiro.`}
          confirmLabel="Excluir cliente"
          pending={deleteMutation.isPending}
          onCancel={() => setConfirmDelete(null)}
          onConfirm={() => deleteMutation.mutate(confirmDelete.id)}
        />
      ) : null}
    </section>
  );
}

function ClientForm({ initial, toast, invalidate, onClose }: {
  initial: ClientFormState; toast: (m: string) => void; invalidate: () => void; onClose: () => void;
}) {
  const [form, setForm] = useState(initial);
  const [error, setError] = useState("");
  const set = (patch: Partial<ClientFormState>) => setForm((f) => ({ ...f, ...patch }));
  const save = useMutation({
    mutationFn: () => api.saveClient(form),
    onSuccess: () => { invalidate(); toast(form.id ? "Cliente atualizada." : "Cliente cadastrada."); onClose(); },
    onError: (e) => setError(e instanceof Error ? e.message : "Não consegui salvar."),
  });
  return (
    <Sheet title={form.id ? "Editar cliente" : "Nova cliente"} onClose={onClose}>
      <div className="space-y-4">
        <Field label="Nome *">
          <input aria-label="Nome da cliente" {...FIELDS.saveClient.name} className={inputCls} value={form.name} onChange={(e) => set({ name: e.target.value })} placeholder="Ex.: Mariana Souza" />
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="WhatsApp">
            <input aria-label="WhatsApp" {...FIELDS.saveClient.whatsapp} inputMode="tel" className={inputCls} value={form.whatsapp} onChange={(e) => set({ whatsapp: e.target.value })} placeholder="(38) 99999-0000" />
          </Field>
          <Field label="Aniversário">
            <input aria-label="Aniversário" type="date" className={inputCls} value={form.birthday} onChange={(e) => set({ birthday: e.target.value })} />
          </Field>
          <Field label="Formato preferido">
            <input aria-label="Formato preferido" {...FIELDS.saveClient.nailFormat} className={inputCls} value={form.nailFormat} onChange={(e) => set({ nailFormat: e.target.value })} placeholder="Ex.: Almond média" />
          </Field>
          <Field label="Cores que ama">
            <input aria-label="Cores favoritas" {...FIELDS.saveClient.favoriteColors} className={inputCls} value={form.favoriteColors} onChange={(e) => set({ favoriteColors: e.target.value })} placeholder="Ex.: Nude, vermelho cereja" />
          </Field>
        </div>
        <Field label="Alergia a algum produto?">
          <input aria-label="Alergia a produto" {...FIELDS.saveClient.allergy} className={inputCls} value={form.allergy} onChange={(e) => set({ allergy: e.target.value })} placeholder="Ex.: Acetona — usar removedor sem acetona" />
        </Field>
        <Field label="Observações">
          <textarea aria-label="Observações" {...FIELDS.saveClient.notes} className={inputCls} rows={2} value={form.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="Preferências de horário, detalhes que ela gosta…" />
        </Field>
        {error ? <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p> : null}
        <button
          type="button" className={`${btnPrimary} w-full`} disabled={save.isPending}
          onClick={() => {
            if (!form.name.trim()) { setError("Informe o nome da cliente para salvar."); return; }
            setError("");
            save.mutate();
          }}
        >
          {save.isPending ? "Salvando…" : form.id ? "Salvar alterações" : "Cadastrar cliente"}
        </button>
      </div>
    </Sheet>
  );
}

/* ---------------- Serviços e pacotes ---------------- */

type ServiceFormState = {
  id?: number; name: string; price: string; durationMin: string;
  active: boolean; isPackage: boolean; sessions: string;
};

function ServicesTab({ data, toast, invalidate }: Omit<TabProps, "settings">) {
  const [form, setForm] = useState<ServiceFormState | null>(null);
  const [pkgForm, setPkgForm] = useState<{ clientId: number; serviceName: string; totalSessions: string; price: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Service | null>(null);

  const toggleMutation = useAction(
    (s: Service) => api.saveService({
      id: s.id, name: s.name, priceCents: s.priceCents, durationMin: s.durationMin,
      active: !s.active, isPackage: s.isPackage, sessions: s.sessions,
    }),
    { toast, invalidate, success: "Serviço atualizado." },
  );
  const deleteMutation = useAction(
    (id: number) => api.deleteService({ id }),
    { toast, invalidate, success: "Serviço excluído.", onSuccess: () => setConfirmDelete(null) },
  );
  const useSession = useAction(
    (args: { id: number; delta: number }) => api.usePackageSession(args),
    { toast, invalidate },
  );
  const deletePackage = useAction(
    (id: number) => api.deletePackage({ id }),
    { toast, invalidate, success: "Pacote excluído." },
  );
  const savePackage = useMutation({
    mutationFn: () => api.savePackage({
      clientId: pkgForm?.clientId ?? 0,
      serviceName: pkgForm?.serviceName ?? "",
      totalSessions: Number(pkgForm?.totalSessions) || 0,
      usedSessions: 0,
      priceCents: parseMoney(pkgForm?.price ?? "0") || 0,
    }),
    onSuccess: () => { invalidate(); toast("Pacote registrado para a cliente."); setPkgForm(null); },
    onError: (e) => toast(e instanceof Error ? e.message : "Não consegui salvar o pacote."),
  });

  const openEdit = (s: Service) => setForm({
    id: s.id, name: s.name, price: centsToInput(s.priceCents), durationMin: String(s.durationMin),
    active: s.active, isPackage: s.isPackage, sessions: String(s.sessions),
  });

  return (
    <section aria-label="Serviços">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-display text-3xl font-bold">Serviços</h2>
        <button
          type="button" className={`${btnPrimary} ml-auto`}
          onClick={() => setForm({ name: "", price: "", durationMin: "60", active: true, isPackage: false, sessions: "4" })}
        >
          <Plus size={18} /> Novo serviço
        </button>
      </div>
      <p className="mt-1 text-sm text-[var(--dim)]">Catálogo com preço e duração — ao agendar, os valores já vêm preenchidos.</p>

      {data.services.length === 0 ? (
        <div className="mt-4">
          <EmptyState title="Nenhum serviço no catálogo" hint="Cadastre mão, pé, alongamento e o que mais você oferece, com preço e duração." />
        </div>
      ) : (
        <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {data.services.map((s) => (
            <li key={s.id} className={`${cardCls} ${s.active ? "" : "opacity-60"}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-lg font-bold">{s.name}</p>
                  <p className="text-sm text-[var(--dim)]">
                    {s.durationMin} min{s.isPackage ? ` · pacote de ${s.sessions} sessões` : ""}{s.active ? "" : " · desativado"}
                  </p>
                </div>
                <p className="font-display shrink-0 text-xl font-bold text-[var(--accent)]">{brl(s.priceCents)}</p>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <button type="button" className={btnGhost} onClick={() => openEdit(s)}><Pencil size={15} /> Editar</button>
                <button type="button" className={btnGhost} disabled={toggleMutation.isPending} onClick={() => toggleMutation.mutate(s)}>
                  {s.active ? "Desativar" : "Ativar"}
                </button>
                <button type="button" aria-label={`Excluir serviço ${s.name}`} className={btnGhost} onClick={() => setConfirmDelete(s)}>
                  <Trash2 size={15} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-8 flex flex-wrap items-center gap-2">
        <h3 className="font-display text-2xl font-bold">Pacotes e fidelidade</h3>
        <button
          type="button" className={`${btnSoft} ml-auto`}
          onClick={() => {
            const first = data.clients[0];
            if (!first) { toast("Cadastre uma cliente antes de criar um pacote."); return; }
            setPkgForm({ clientId: first.id, serviceName: "Pacote mensal mão + pé", totalSessions: "4", price: "220,00" });
          }}
        >
          <Plus size={16} /> Novo pacote
        </button>
      </div>
      <p className="mt-1 text-sm text-[var(--dim)]">Sessões restantes de cada cliente, sem precisar anotar no caderno.</p>

      {data.packages.length === 0 ? (
        <div className="mt-4">
          <EmptyState title="Nenhum pacote ativo" hint="Quando uma cliente fechar um pacote mensal, registre aqui e baixe uma sessão a cada visita." />
        </div>
      ) : (
        <ul className="mt-4 space-y-3">
          {data.packages.map((p) => {
            const remaining = p.totalSessions - p.usedSessions;
            const client = data.clients.find((c) => c.id === p.clientId);
            return (
              <li key={p.id} className={cardCls}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold">{client?.name ?? "Cliente removida"}</p>
                    <p className="text-sm text-[var(--dim)]">{p.serviceName} · {brl(p.priceCents)}</p>
                  </div>
                  <span className="rounded-full px-3 py-1 text-sm font-bold" style={{ color: remaining === 0 ? "#dc2626" : "var(--sage)", background: "var(--surface-alt)" }}>
                    {remaining === 0 ? "Pacote encerrado" : `${remaining} ${remaining === 1 ? "sessão restante" : "sessões restantes"}`}
                  </span>
                </div>
                <div className="mt-3 flex items-center gap-1.5" aria-label={`${p.usedSessions} de ${p.totalSessions} sessões usadas`}>
                  {Array.from({ length: p.totalSessions }, (_, i) => (
                    <span key={i} className={`h-2.5 flex-1 rounded-full ${i < p.usedSessions ? "bg-[var(--accent)]" : "bg-[var(--border)]"}`} />
                  ))}
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <button
                    type="button" className={btnSoft} disabled={remaining === 0 || useSession.isPending}
                    aria-label={`Baixar uma sessão do pacote de ${client?.name ?? "cliente"}`}
                    onClick={() => useSession.mutate({ id: p.id, delta: 1 }, { onSuccess: (r) => toast(`Sessão baixada. Restam ${r.remaining}.`) })}
                  >
                    <Check size={15} /> Baixar sessão
                  </button>
                  <button
                    type="button" className={btnGhost} disabled={p.usedSessions === 0 || useSession.isPending}
                    aria-label={`Devolver uma sessão do pacote de ${client?.name ?? "cliente"}`}
                    onClick={() => useSession.mutate({ id: p.id, delta: -1 }, { onSuccess: () => toast("Sessão devolvida ao pacote.") })}
                  >
                    <RotateCcw size={15} /> Devolver
                  </button>
                  <button type="button" aria-label={`Excluir pacote de ${client?.name ?? "cliente"}`} className={btnGhost} onClick={() => deletePackage.mutate(p.id)}>
                    <Trash2 size={15} />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {form ? <ServiceForm initial={form} toast={toast} invalidate={invalidate} onClose={() => setForm(null)} /> : null}
      {pkgForm ? (
        <Sheet title="Novo pacote para cliente" onClose={() => setPkgForm(null)}>
          <div className="space-y-4">
            <Field label="Cliente">
              <select aria-label="Cliente do pacote" className={inputCls} value={pkgForm.clientId} onChange={(e) => setPkgForm({ ...pkgForm, clientId: Number(e.target.value) })}>
                {data.clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label="Nome do pacote">
              <input aria-label="Nome do pacote" {...FIELDS.savePackage.serviceName} className={inputCls} value={pkgForm.serviceName} onChange={(e) => setPkgForm({ ...pkgForm, serviceName: e.target.value })} placeholder="Ex.: Pacote mensal mão + pé" />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Total de sessões">
                <input aria-label="Total de sessões" {...FIELDS.savePackage.totalSessions} type="number" className={inputCls} value={pkgForm.totalSessions} onChange={(e) => setPkgForm({ ...pkgForm, totalSessions: e.target.value })} />
              </Field>
              <Field label="Valor do pacote (R$)">
                <input aria-label="Valor do pacote" inputMode="decimal" className={inputCls} value={pkgForm.price} onChange={(e) => setPkgForm({ ...pkgForm, price: e.target.value })} placeholder="220,00" />
              </Field>
            </div>
            <button
              type="button" className={`${btnPrimary} w-full`} disabled={savePackage.isPending}
              onClick={() => {
                if (!pkgForm.serviceName.trim()) { toast("Dê um nome ao pacote."); return; }
                if (!Number(pkgForm.totalSessions) || Number(pkgForm.totalSessions) < 1) { toast("Informe o total de sessões."); return; }
                savePackage.mutate();
              }}
            >
              {savePackage.isPending ? "Salvando…" : "Registrar pacote"}
            </button>
          </div>
        </Sheet>
      ) : null}
      {confirmDelete ? (
        <ConfirmSheet
          title="Excluir serviço?"
          body={`“${confirmDelete.name}” sairá do catálogo. Atendimentos antigos com esse serviço continuam no histórico. Se for só uma pausa, prefira desativar.`}
          confirmLabel="Excluir serviço"
          pending={deleteMutation.isPending}
          onCancel={() => setConfirmDelete(null)}
          onConfirm={() => deleteMutation.mutate(confirmDelete.id)}
        />
      ) : null}
    </section>
  );
}

function ServiceForm({ initial, toast, invalidate, onClose }: {
  initial: ServiceFormState; toast: (m: string) => void; invalidate: () => void; onClose: () => void;
}) {
  const [form, setForm] = useState(initial);
  const [error, setError] = useState("");
  const set = (patch: Partial<ServiceFormState>) => setForm((f) => ({ ...f, ...patch }));
  const save = useMutation({
    mutationFn: () => api.saveService({
      id: form.id, name: form.name, priceCents: parseMoney(form.price),
      durationMin: Number(form.durationMin), active: form.active,
      isPackage: form.isPackage, sessions: Number(form.sessions) || 1,
    }),
    onSuccess: () => { invalidate(); toast(form.id ? "Serviço atualizado." : "Serviço adicionado ao catálogo."); onClose(); },
    onError: (e) => setError(e instanceof Error ? e.message : "Não consegui salvar."),
  });
  return (
    <Sheet title={form.id ? "Editar serviço" : "Novo serviço"} onClose={onClose}>
      <div className="space-y-4">
        <Field label="Nome do serviço *">
          <input aria-label="Nome do serviço" {...FIELDS.saveService.name} className={inputCls} value={form.name} onChange={(e) => set({ name: e.target.value })} placeholder="Ex.: Esmaltação em gel" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Preço (R$)">
            <input aria-label="Preço do serviço" inputMode="decimal" className={inputCls} value={form.price} onChange={(e) => set({ price: e.target.value })} placeholder="70,00" />
          </Field>
          <Field label="Duração (min)">
            <input aria-label="Duração do serviço" {...FIELDS.saveService.durationMin} type="number" className={inputCls} value={form.durationMin} onChange={(e) => set({ durationMin: e.target.value })} />
          </Field>
        </div>
        <label className="flex min-h-11 items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5">
          <input type="checkbox" className="h-5 w-5 accent-[var(--accent)]" checked={form.isPackage} onChange={(e) => set({ isPackage: e.target.checked })} />
          <span className="text-sm font-medium">É um pacote de sessões (fidelidade)</span>
        </label>
        {form.isPackage ? (
          <Field label="Sessões incluídas no pacote">
            <input aria-label="Sessões do pacote" {...FIELDS.saveService.sessions} type="number" className={inputCls} value={form.sessions} onChange={(e) => set({ sessions: e.target.value })} />
          </Field>
        ) : null}
        <label className="flex min-h-11 items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5">
          <input type="checkbox" className="h-5 w-5 accent-[var(--accent)]" checked={form.active} onChange={(e) => set({ active: e.target.checked })} />
          <span className="text-sm font-medium">Serviço ativo (aparece ao agendar)</span>
        </label>
        {error ? <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p> : null}
        <button
          type="button" className={`${btnPrimary} w-full`} disabled={save.isPending}
          onClick={() => {
            if (!form.name.trim()) { setError("Informe o nome do serviço."); return; }
            if (!Number.isFinite(parseMoney(form.price)) || parseMoney(form.price) < 0) { setError("Informe um preço válido, por exemplo 70,00."); return; }
            if (!Number(form.durationMin) || Number(form.durationMin) < 5) { setError("A duração precisa ser de pelo menos 5 minutos."); return; }
            setError("");
            save.mutate();
          }}
        >
          {save.isPending ? "Salvando…" : form.id ? "Salvar alterações" : "Adicionar serviço"}
        </button>
      </div>
    </Sheet>
  );
}

/* ---------------- Financeiro ---------------- */

function FinanceTab({ data, today, toast, invalidate }: Omit<TabProps, "settings"> & { today: string }) {
  const [expenseForm, setExpenseForm] = useState<{ id?: number; description: string; amount: string; date: string; category: string } | null>(null);
  const [error, setError] = useState("");

  const weekStart = mondayOf(today);
  const weekEnd = addDays(weekStart, 6);
  const monthPrefix = today.slice(0, 7);
  const done = data.appointments.filter((a) => a.status === "concluido");
  const sum = (list: Appointment[]) => list.reduce((s, a) => s + a.priceCents, 0);
  const recebidoDia = sum(done.filter((a) => a.date === today));
  const recebidoSemana = sum(done.filter((a) => a.date >= weekStart && a.date <= weekEnd));
  const recebidoMes = sum(done.filter((a) => a.date.startsWith(monthPrefix)));
  const aReceber = sum(data.appointments.filter((a) =>
    (a.status === "confirmado" || a.status === "pendente") && a.date >= today));
  const despesasMes = data.expenses
    .filter((e) => e.date.startsWith(monthPrefix))
    .reduce((s, e) => s + e.amountCents, 0);
  const lucroMes = recebidoMes - despesasMes;
  const paidDone = done.filter((a) => a.priceCents > 0);
  const ticketMedio = paidDone.length ? Math.round(sum(paidDone) / paidDone.length) : 0;

  const byService = new Map<number, number>();
  for (const a of done) byService.set(a.serviceId, (byService.get(a.serviceId) ?? 0) + 1);
  const topServiceId = [...byService.entries()].sort((a, b) => b[1] - a[1])[0];
  const topService = topServiceId ? data.services.find((s) => s.id === topServiceId[0]) : undefined;

  const byPayment = (Object.keys(PAYMENT_LABEL) as Payment[]).map((p) => ({
    payment: p,
    total: sum(done.filter((a) => a.paymentMethod === p && a.date.startsWith(monthPrefix))),
  }));
  const maxPayment = Math.max(1, ...byPayment.map((b) => b.total));

  const last7 = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(today, i - 6);
    return { date: d, total: sum(done.filter((a) => a.date === d)) };
  });
  const maxDay = Math.max(1, ...last7.map((d) => d.total));

  const saveExpense = useMutation({
    mutationFn: () => api.saveExpense({
      id: expenseForm?.id,
      description: expenseForm?.description ?? "",
      amountCents: parseMoney(expenseForm?.amount ?? ""),
      date: expenseForm?.date ?? today,
      category: expenseForm?.category ?? "Materiais",
    }),
    onSuccess: () => { invalidate(); toast("Despesa lançada."); setExpenseForm(null); },
    onError: (e) => setError(e instanceof Error ? e.message : "Não consegui salvar a despesa."),
  });
  const deleteExpense = useAction(
    (id: number) => api.deleteExpense({ id }),
    { toast, invalidate, success: "Despesa excluída." },
  );

  const statCard = (label: string, value: string, hint?: string, color?: string, wrap = false) => (
    <div className={cardCls}>
      <p className="text-xs font-semibold uppercase tracking-wide text-[var(--dim)]">{label}</p>
      <p className={`font-display mt-1 text-xl font-bold sm:text-2xl ${wrap ? "break-words" : "whitespace-nowrap"}`} style={color ? { color } : undefined}>{value}</p>
      {hint ? <p className="mt-0.5 text-xs text-[var(--dim)]">{hint}</p> : null}
    </div>
  );

  return (
    <section aria-label="Financeiro">
      <h2 className="font-display text-3xl font-bold">Financeiro</h2>
      <p className="mt-1 text-sm text-[var(--dim)]">Quanto entrou, quanto ainda vai entrar e quanto sobrou — sem planilha.</p>

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {statCard("Recebido hoje", brl(recebidoDia), fmtDateLong(today))}
        {statCard("Recebido na semana", brl(recebidoSemana), `${fmtDateShort(weekStart)} a ${fmtDateShort(weekEnd)}`)}
        {statCard("Recebido no mês", brl(recebidoMes), "atendimentos concluídos")}
        {statCard("A receber", brl(aReceber), "horários confirmados e pendentes", "var(--gold)")}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {statCard("Despesas do mês", brl(despesasMes), "materiais, fixas e divulgação")}
        {statCard("Lucro estimado do mês", brl(lucroMes), "recebido menos despesas", lucroMes >= 0 ? "var(--sage)" : "#dc2626")}
        {statCard("Ticket médio", brl(ticketMedio), "por atendimento pago")}
        {statCard("Serviço mais vendido", topService?.name ?? "—", topServiceId ? `${topServiceId[1]} atendimentos concluídos` : "sem atendimentos ainda", undefined, true)}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-3 lg:grid-cols-2">
        <div className={cardCls}>
          <h3 className="flex items-center gap-1.5 font-bold"><TrendingUp size={17} className="text-[var(--accent)]" /> Recebido nos últimos 7 dias</h3>
          <div className="mt-4 flex h-36 items-end gap-2" role="img" aria-label={last7.map((d) => `${fmtDateShort(d.date)}: ${brl(d.total)}`).join("; ")}>
            {last7.map((d) => (
              <div key={d.date} className="flex flex-1 flex-col items-center gap-1.5">
                <span className="text-[10px] font-semibold text-[var(--dim)]">{d.total > 0 ? brl(d.total).replace(",00", "") : ""}</span>
                <div
                  className={`w-full rounded-t-xl ${d.date === today ? "bg-[var(--accent)]" : "bg-[var(--accent-soft)]"}`}
                  style={{ height: `${Math.max(4, (d.total / maxDay) * 96)}px` }}
                />
                <span className="text-[11px] font-medium capitalize text-[var(--dim)]">
                  {new Date(`${d.date}T12:00:00`).toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "")}
                </span>
              </div>
            ))}
          </div>
        </div>
        <div className={cardCls}>
          <h3 className="flex items-center gap-1.5 font-bold"><Banknote size={17} className="text-[var(--accent)]" /> Recebido no mês por forma de pagamento</h3>
          <div className="mt-4 space-y-3">
            {byPayment.map((b) => (
              <div key={b.payment}>
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">{PAYMENT_LABEL[b.payment]}</span>
                  <span className="font-bold">{brl(b.total)}</span>
                </div>
                <div className="mt-1 h-2.5 rounded-full bg-[var(--surface-alt)]">
                  <div className="h-full rounded-full bg-[var(--accent)]" style={{ width: `${(b.total / maxPayment) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-[var(--dim)]">Sessões de pacote aparecem como R$ 0,00 no dia — o valor entra quando o pacote é vendido.</p>
        </div>
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-2">
        <h3 className="font-display text-2xl font-bold">Despesas</h3>
        <button
          type="button" className={`${btnSoft} ml-auto`}
          onClick={() => { setError(""); setExpenseForm({ description: "", amount: "", date: today, category: "Materiais" }); }}
        >
          <Plus size={16} /> Nova despesa
        </button>
      </div>
      {data.expenses.length === 0 ? (
        <div className="mt-4">
          <EmptyState title="Nenhuma despesa lançada" hint="Lance esmaltes, gel, internet e divulgação para enxergar o lucro de verdade." />
        </div>
      ) : (
        <ul className="mt-4 space-y-2">
          {[...data.expenses].sort((a, b) => b.date.localeCompare(a.date)).map((e) => (
            <li key={e.id} className={`${cardCls} flex flex-wrap items-center gap-3 !p-3.5`}>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{e.description}</p>
                <p className="text-sm text-[var(--dim)]">{e.category} · {fmtDateShort(e.date)}</p>
              </div>
              <p className="font-display text-lg font-bold text-red-600">− {brl(e.amountCents)}</p>
              <button
                type="button" className={btnGhost} aria-label={`Editar despesa ${e.description}`}
                onClick={() => { setError(""); setExpenseForm({ id: e.id, description: e.description, amount: centsToInput(e.amountCents), date: e.date, category: e.category }); }}
              >
                <Pencil size={15} />
              </button>
              <button type="button" className={btnGhost} aria-label={`Excluir despesa ${e.description}`} onClick={() => deleteExpense.mutate(e.id)}>
                <Trash2 size={15} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {expenseForm ? (
        <Sheet title={expenseForm.id ? "Editar despesa" : "Nova despesa"} onClose={() => setExpenseForm(null)}>
          <div className="space-y-4">
            <Field label="Descrição *">
              <input aria-label="Descrição da despesa" {...FIELDS.saveExpense.description} className={inputCls} value={expenseForm.description} onChange={(e) => setExpenseForm({ ...expenseForm, description: e.target.value })} placeholder="Ex.: Esmaltes e bases" />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Valor (R$)">
                <input aria-label="Valor da despesa" inputMode="decimal" className={inputCls} value={expenseForm.amount} onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })} placeholder="128,00" />
              </Field>
              <Field label="Data">
                <input aria-label="Data da despesa" type="date" className={inputCls} value={expenseForm.date} onChange={(e) => setExpenseForm({ ...expenseForm, date: e.target.value })} />
              </Field>
            </div>
            <Field label="Categoria">
              <select aria-label="Categoria da despesa" className={inputCls} value={expenseForm.category} onChange={(e) => setExpenseForm({ ...expenseForm, category: e.target.value })}>
                <option>Materiais</option>
                <option>Fixas</option>
                <option>Divulgação</option>
                <option>Equipamentos</option>
                <option>Outros</option>
              </select>
            </Field>
            {error ? <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p> : null}
            <button
              type="button" className={`${btnPrimary} w-full`} disabled={saveExpense.isPending}
              onClick={() => {
                if (!expenseForm.description.trim()) { setError("Descreva a despesa para salvar."); return; }
                if (!Number.isFinite(parseMoney(expenseForm.amount)) || parseMoney(expenseForm.amount) <= 0) { setError("Informe um valor válido, por exemplo 128,00."); return; }
                if (!expenseForm.date) { setError("Informe a data da despesa."); return; }
                setError("");
                saveExpense.mutate();
              }}
            >
              {saveExpense.isPending ? "Salvando…" : "Salvar despesa"}
            </button>
          </div>
        </Sheet>
      ) : null}
    </section>
  );
}

/* ---------------- Personalizar (prospecção) ---------------- */

function PersonalizeTab({ settings, photoUrl, setPhotoUrl, toast, invalidate }: {
  settings: Settings;
  photoUrl: string;
  setPhotoUrl: (u: string) => void;
  toast: (m: string) => void;
  invalidate: () => void;
}) {
  const [form, setForm] = useState<Settings>(settings);
  const [confirmRestore, setConfirmRestore] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const set = (patch: Partial<Settings>) => setForm((f) => ({ ...f, ...patch }));

  const save = useAction(
    (s: Settings) => api.saveSettings(s),
    { toast, invalidate, success: "Personalização salva. A demo já está com a cara dela!" },
  );
  const restore = useAction(
    () => api.restoreDemo({}),
    { toast, invalidate, success: "Demo restaurada com os dados fictícios originais.", onSuccess: () => setConfirmRestore(false) },
  );

  const personalizedLink = (): string | null => {
    const base = form.baseUrl.trim();
    if (!base || !/^https?:\/\//i.test(base)) return null;
    const params = new URLSearchParams();
    if (form.ownerName.trim()) params.set("nome", form.ownerName.trim());
    if (form.spaceName.trim()) params.set("espaco", form.spaceName.trim());
    if (form.city.trim()) params.set("cidade", form.city.trim());
    if (form.instagram.trim()) params.set("instagram", form.instagram.trim());
    if (form.whatsapp.trim()) params.set("whatsapp", form.whatsapp.trim());
    if (form.theme) params.set("cor", form.theme);
    const qs = params.toString();
    if (!qs) return base;
    return `${base}${base.includes("?") ? "&" : "?"}${qs}`;
  };

  const copyLink = async () => {
    const link = personalizedLink();
    if (!link) {
      toast("Preencha o link público base primeiro — sem ele, o link personalizado não abre para a prospect.");
      return;
    }
    toast((await copyText(link)) ? "Link personalizado copiado, prontinho para enviar." : "Não consegui copiar o link.");
  };

  const copyApproach = async () => {
    const nome = form.ownerName.trim() ? firstName(form.ownerName) : "";
    const text = `Oi${nome ? `, ${nome}` : ""}! Tudo bem? Vi seu trabalho aqui no Instagram e achei lindo 💅 Eu ajudo manicures a organizarem horários, clientes e financeiro pelo celular, sem caderno e sem planilha. Posso te mostrar uma demonstração rapidinha, sem compromisso? É só responder por aqui que eu te mando 😊`;
    toast((await copyText(text)) ? "Mensagem de abordagem copiada (sem link, pedindo permissão)." : "Não consegui copiar a mensagem.");
  };

  const copyDemoMessage = async () => {
    const link = personalizedLink();
    if (!link) {
      toast("Preencha o link público base para copiar a mensagem com a demo — nunca envie só a cauda de parâmetros.");
      return;
    }
    const nome = form.ownerName.trim() ? firstName(form.ownerName) : "";
    const espaco = form.spaceName.trim() || "seu espaço";
    const text = `Oi${nome ? `, ${nome}` : ""}! Como prometido, preparei uma demonstração da agenda digital já personalizada para o ${espaco} 💅 É só abrir e testar: dá para ver os horários do dia, as clientes, os pacotes e o financeiro. Os dados são fictícios, só para você conhecer. Abre aqui: ${link}\n\nDepois me conta o que achou? 😊`;
    toast((await copyText(text)) ? "Mensagem com a demo copiada, com o link completo." : "Não consegui copiar a mensagem.");
  };

  const nextProspect = () => {
    const cleared: Settings = {
      ownerName: "", spaceName: "", city: "", instagram: "", whatsapp: "",
      theme: "framboesa", baseUrl: form.baseUrl,
    };
    setForm(cleared);
    setPhotoUrl("");
    save.mutate(cleared, { onSuccess: () => toast("Pronto para a próxima prospect — personalização limpa, link base mantido.") });
  };

  const onPhoto = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) { toast("Escolha um arquivo de imagem para a foto/logo."); return; }
    setPhotoUrl(URL.createObjectURL(file));
    toast("Foto aplicada como prévia neste aparelho.");
  };

  return (
    <section aria-label="Personalizar">
      <h2 className="font-display text-3xl font-bold">Personalizar para prospectar</h2>
      <p className="mt-1 text-sm text-[var(--dim)]">
        Deixe a demo com a cara da manicure antes de apresentar: nome, espaço, cidade, Instagram, WhatsApp e cor.
        Os mesmos dados também podem vir pela URL (<code>?nome=Gabi&amp;espaco=Espaço Gabi Nails&amp;cor=vinho</code>).
      </p>

      <div className={`${cardCls} mt-4 space-y-4`}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Nome da manicure">
            <input aria-label="Nome da manicure" {...FIELDS.saveSettings.ownerName} className={inputCls} value={form.ownerName} onChange={(e) => set({ ownerName: e.target.value })} placeholder="Ex.: Gabi" />
          </Field>
          <Field label="Nome do espaço">
            <input aria-label="Nome do espaço" {...FIELDS.saveSettings.spaceName} className={inputCls} value={form.spaceName} onChange={(e) => set({ spaceName: e.target.value })} placeholder="Ex.: Espaço Gabi Nails" />
          </Field>
          <Field label="Cidade">
            <input aria-label="Cidade" {...FIELDS.saveSettings.city} className={inputCls} value={form.city} onChange={(e) => set({ city: e.target.value })} placeholder="Ex.: Montes Claros - MG" />
          </Field>
          <Field label="Instagram">
            <input aria-label="Instagram" {...FIELDS.saveSettings.instagram} className={inputCls} value={form.instagram} onChange={(e) => set({ instagram: e.target.value })} placeholder="@gabinails" />
          </Field>
          <Field label="WhatsApp do espaço">
            <input aria-label="WhatsApp do espaço" {...FIELDS.saveSettings.whatsapp} inputMode="tel" className={inputCls} value={form.whatsapp} onChange={(e) => set({ whatsapp: e.target.value })} placeholder="(38) 99999-0000" />
          </Field>
        </div>

        <div>
          <span className={labelCls}>Cor da demo (1 clique)</span>
          <div className="flex flex-wrap gap-2">
            {Object.entries(THEMES).map(([key, t]) => (
              <button
                key={key} type="button" aria-label={`Cor ${t.label}`} aria-pressed={form.theme === key}
                onClick={() => set({ theme: key })}
                className={`flex min-h-11 items-center gap-2 rounded-full border px-3.5 py-2 text-sm font-semibold ${form.theme === key ? "border-[var(--text)]" : "border-[var(--border)]"}`}
              >
                <span className="h-5 w-5 rounded-full" style={{ background: t.accent }} />
                {t.label}
                {form.theme === key ? <Check size={15} /> : null}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-[var(--dim)]">A cor muda na hora ao salvar — e viaja no link personalizado.</p>
        </div>

        <div>
          <span className={labelCls}>Foto ou logo do espaço</span>
          <div className="flex flex-wrap items-center gap-3">
            {photoUrl ? <img src={photoUrl} alt="Prévia da foto do espaço" className="h-14 w-14 rounded-full object-cover" /> : null}
            <input
              ref={fileRef} type="file" accept="image/*" className="hidden" aria-label="Enviar foto ou logo"
              onChange={(e) => onPhoto(e.target.files?.[0])}
            />
            <button type="button" className={btnGhost} onClick={() => fileRef.current?.click()}>
              {photoUrl ? "Trocar foto" : "Escolher foto/logo"}
            </button>
            {photoUrl ? <button type="button" className={btnGhost} onClick={() => setPhotoUrl("")}>Remover</button> : null}
          </div>
          <p className="mt-1.5 text-xs text-[var(--dim)]">
            A foto é só uma prévia neste aparelho: ela <strong>não viaja no link</strong> personalizado. Para a prospect ver a foto dela, mostre a demo ao vivo ou por print/vídeo.
          </p>
        </div>

        <button type="button" className={`${btnPrimary} w-full sm:w-auto`} disabled={save.isPending} onClick={() => save.mutate(form)}>
          {save.isPending ? "Salvando…" : "Salvar personalização"}
        </button>
      </div>

      <div className={`${cardCls} mt-4 space-y-4`}>
        <div>
          <h3 className="font-display text-xl font-bold">Link personalizado e mensagens</h3>
          <p className="mt-1 text-sm text-[var(--dim)]">
            Cole o link público desta demo uma vez. O botão de copiar só gera o link completo (base + personalização) — nunca só a cauda de parâmetros.
          </p>
        </div>
        <Field label="Link público base (opcional)">
          <input
            aria-label="Link público base" {...FIELDS.saveSettings.baseUrl} inputMode="url" className={inputCls}
            value={form.baseUrl} onChange={(e) => set({ baseUrl: e.target.value })}
            placeholder="https://… (link público da demo)"
          />
        </Field>
        {form.baseUrl.trim() && !/^https?:\/\//i.test(form.baseUrl.trim()) ? (
          <p className="text-sm font-medium text-red-600">O link base precisa começar com https:// para funcionar.</p>
        ) : null}
        <div className="flex flex-col gap-2">
          <button type="button" className={btnGhost} onClick={copyApproach}>
            <MessageCircle size={16} /> Copiar abordagem (pedir permissão, sem link)
          </button>
          <button type="button" className={btnGhost} onClick={copyDemoMessage}>
            <Send size={16} /> Copiar mensagem com a demo
          </button>
          <button type="button" className={btnSoft} onClick={copyLink}>
            <Link2 size={16} /> Copiar link personalizado
          </button>
        </div>
        <p className="text-xs text-[var(--dim)]">
          Salve a personalização antes de copiar, para o link sair com os dados mais recentes. A mensagem com a demo só é copiada quando há link base válido.
        </p>
      </div>

      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <button type="button" className={`${btnPrimary} flex-1`} disabled={save.isPending} onClick={nextProspect}>
          <UserPlus size={17} /> Próxima prospect
        </button>
        <button type="button" className={`${btnGhost} flex-1`} onClick={() => setConfirmRestore(true)}>
          <RotateCcw size={16} /> Restaurar demo
        </button>
      </div>
      <p className="mt-2 text-xs text-[var(--dim)]">
        “Próxima prospect” limpa nome, espaço, cidade, Instagram, WhatsApp, cor e foto, mantendo o link público base.
        “Restaurar demo” apaga tudo e volta aos dados fictícios originais.
      </p>

      {confirmRestore ? (
        <ConfirmSheet
          title="Restaurar a demo?"
          body="Todos os dados atuais (clientes, horários, serviços, financeiro e personalização) serão apagados e substituídos pelos dados fictícios originais da demonstração."
          confirmLabel="Restaurar demo"
          pending={restore.isPending}
          onCancel={() => setConfirmRestore(false)}
          onConfirm={() => restore.mutate(undefined as void)}
        />
      ) : null}
    </section>
  );
}
