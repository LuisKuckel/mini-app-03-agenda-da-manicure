import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { asc, eq } from "drizzle-orm";
import * as schema from "./schema";

const paymentEnum = z.enum(["pix", "cartao", "dinheiro", "pacote"]);
const statusEnum = z.enum(["confirmado", "pendente", "concluido", "cancelado", "faltou"]);
const dateRe = /^\d{4}-\d{2}-\d{2}$/;
const timeRe = /^\d{2}:\d{2}$/;

const clientOut = z.object({
  id: z.number(), name: z.string(), whatsapp: z.string(), birthday: z.string(),
  nailFormat: z.string(), favoriteColors: z.string(), allergy: z.string(), notes: z.string(),
});
const serviceOut = z.object({
  id: z.number(), name: z.string(), priceCents: z.number(), durationMin: z.number(),
  active: z.boolean(), isPackage: z.boolean(), sessions: z.number(),
});
const appointmentOut = z.object({
  id: z.number(), clientId: z.number(), serviceId: z.number(), date: z.string(), time: z.string(),
  durationMin: z.number(), priceCents: z.number(), paymentMethod: paymentEnum, status: statusEnum, notes: z.string(),
});
const expenseOut = z.object({
  id: z.number(), description: z.string(), amountCents: z.number(), date: z.string(), category: z.string(),
});
const packageOut = z.object({
  id: z.number(), clientId: z.number(), serviceName: z.string(),
  totalSessions: z.number(), usedSessions: z.number(), priceCents: z.number(),
});
const settingsOut = z.object({
  ownerName: z.string(), spaceName: z.string(), city: z.string(), instagram: z.string(),
  whatsapp: z.string(), theme: z.string(), baseUrl: z.string(),
});
const okResponse = z.object({ ok: z.literal(true) });

function todaySP(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}
function addDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
function toMinutes(time: string): number {
  const [h = 0, m = 0] = time.split(":").map(Number);
  return h * 60 + m;
}

async function loadState(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const [clients, services, appointments, expenses, packages, settingsRows] = await Promise.all([
    db.select().from(schema.clients).orderBy(asc(schema.clients.name)),
    db.select().from(schema.services).orderBy(asc(schema.services.id)),
    db.select().from(schema.appointments).orderBy(asc(schema.appointments.date), asc(schema.appointments.time)),
    db.select().from(schema.expenses).orderBy(asc(schema.expenses.date)),
    db.select().from(schema.clientPackages).orderBy(asc(schema.clientPackages.id)),
    db.select().from(schema.settings).where(eq(schema.settings.id, 1)),
  ]);
  const s = settingsRows[0];
  return {
    today: todaySP(),
    clients: clients.map((c) => ({
      id: c.id, name: c.name, whatsapp: c.whatsapp, birthday: c.birthday,
      nailFormat: c.nailFormat, favoriteColors: c.favoriteColors, allergy: c.allergy, notes: c.notes,
    })),
    services: services.map((v) => ({
      id: v.id, name: v.name, priceCents: v.priceCents, durationMin: v.durationMin,
      active: v.active === 1, isPackage: v.isPackage === 1, sessions: v.sessions,
    })),
    appointments: appointments.map((a) => ({
      id: a.id, clientId: a.clientId, serviceId: a.serviceId, date: a.date, time: a.time,
      durationMin: a.durationMin, priceCents: a.priceCents, paymentMethod: a.paymentMethod,
      status: a.status, notes: a.notes,
    })),
    expenses: expenses.map((e) => ({
      id: e.id, description: e.description, amountCents: e.amountCents, date: e.date, category: e.category,
    })),
    packages: packages.map((p) => ({
      id: p.id, clientId: p.clientId, serviceName: p.serviceName,
      totalSessions: p.totalSessions, usedSessions: p.usedSessions, priceCents: p.priceCents,
    })),
    settings: {
      ownerName: s?.ownerName ?? "", spaceName: s?.spaceName ?? "", city: s?.city ?? "",
      instagram: s?.instagram ?? "", whatsapp: s?.whatsapp ?? "",
      theme: s?.theme ?? "framboesa", baseUrl: s?.baseUrl ?? "",
    },
  };
}

async function seed(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const today = todaySP();
  const month = today.slice(0, 7);
  const clientRows = await db.insert(schema.clients).values([
    { name: "Mariana Souza", whatsapp: "(38) 99912-3456", birthday: `${month}-12`, nailFormat: "Almond média", favoriteColors: "Nude, vermelho cereja", allergy: "", notes: "Prefere horário no fim da tarde." },
    { name: "Juliana Prado", whatsapp: "(38) 98877-1020", birthday: "1994-03-08", nailFormat: "Quadrada curta", favoriteColors: "Rosa claro, francesinha", allergy: "Acetona — usar removedor sem acetona", notes: "" },
    { name: "Camila Ferreira", whatsapp: "(38) 99145-8890", birthday: `${month}-25`, nailFormat: "Stiletto longa", favoriteColors: "Preto, dourado", allergy: "", notes: "Adora nail art elaborada." },
    { name: "Beatriz Lima", whatsapp: "(38) 99730-2214", birthday: "1998-07-19", nailFormat: "Oval curta", favoriteColors: "Verde sálvia, lilás", allergy: "", notes: "Cliente do pacote mensal." },
    { name: "Fernanda Rocha", whatsapp: "(38) 98412-6677", birthday: "1990-11-02", nailFormat: "Almond longa", favoriteColors: "Vinho, marrom", allergy: "Gel de uma marca específica — testar antes", notes: "" },
    { name: "Patrícia Mendes", whatsapp: "(38) 99988-3345", birthday: "1987-05-27", nailFormat: "Quadrada média", favoriteColors: "Azul bebê, branco", allergy: "", notes: "Vem a cada 15 dias, religiosamente." },
    { name: "Aline Cardoso", whatsapp: "(38) 99120-7788", birthday: "2001-09-14", nailFormat: "Bailarina média", favoriteColors: "Rosa pink, glitter", allergy: "", notes: "" },
    { name: "Renata Alves", whatsapp: "(38) 98801-9902", birthday: "1993-01-30", nailFormat: "Oval média", favoriteColors: "Nude rosado", allergy: "", notes: "Sumiu há umas semanas — chamar para retorno." },
  ]).returning();
  const serviceRows = await db.insert(schema.services).values([
    { name: "Mão simples", priceCents: 3500, durationMin: 45, active: 1, isPackage: 0, sessions: 1 },
    { name: "Pé simples", priceCents: 4000, durationMin: 50, active: 1, isPackage: 0, sessions: 1 },
    { name: "Mão + Pé", priceCents: 6500, durationMin: 90, active: 1, isPackage: 0, sessions: 1 },
    { name: "Alongamento em gel", priceCents: 15000, durationMin: 120, active: 1, isPackage: 0, sessions: 1 },
    { name: "Manutenção de alongamento", priceCents: 9000, durationMin: 90, active: 1, isPackage: 0, sessions: 1 },
    { name: "Esmaltação em gel", priceCents: 7000, durationMin: 60, active: 1, isPackage: 0, sessions: 1 },
    { name: "Nail art (por unha)", priceCents: 800, durationMin: 10, active: 1, isPackage: 0, sessions: 1 },
    { name: "Pacote mensal mão + pé (4 sessões)", priceCents: 22000, durationMin: 90, active: 1, isPackage: 1, sessions: 4 },
    { name: "Spa dos pés", priceCents: 5500, durationMin: 60, active: 0, isPackage: 0, sessions: 1 },
  ]).returning();
  const c = (i: number) => clientRows[i]?.id ?? 1;
  const sv = (i: number) => serviceRows[i]?.id ?? 1;
  // serviços: 0 mão,1 pé,2 mão+pé,3 alongamento,4 manutenção,5 gel,6 nail art,7 pacote
  const appts: Array<typeof schema.appointments.$inferInsert> = [
    // histórico (financeiro e retorno)
    { clientId: c(5), serviceId: sv(2), date: addDays(today, -28), time: "09:00", durationMin: 90, priceCents: 6500, paymentMethod: "pix", status: "concluido" },
    { clientId: c(7), serviceId: sv(0), date: addDays(today, -24), time: "14:00", durationMin: 45, priceCents: 3500, paymentMethod: "dinheiro", status: "concluido" },
    { clientId: c(4), serviceId: sv(3), date: addDays(today, -21), time: "10:00", durationMin: 120, priceCents: 15000, paymentMethod: "cartao", status: "concluido" },
    { clientId: c(3), serviceId: sv(2), date: addDays(today, -18), time: "15:30", durationMin: 90, priceCents: 0, paymentMethod: "pacote", status: "concluido" },
    { clientId: c(0), serviceId: sv(5), date: addDays(today, -16), time: "17:00", durationMin: 60, priceCents: 7000, paymentMethod: "pix", status: "concluido" },
    { clientId: c(5), serviceId: sv(2), date: addDays(today, -14), time: "09:00", durationMin: 90, priceCents: 6500, paymentMethod: "pix", status: "concluido" },
    { clientId: c(1), serviceId: sv(2), date: addDays(today, -12), time: "13:30", durationMin: 90, priceCents: 6500, paymentMethod: "cartao", status: "concluido" },
    { clientId: c(6), serviceId: sv(5), date: addDays(today, -9), time: "16:00", durationMin: 60, priceCents: 7000, paymentMethod: "pix", status: "concluido" },
    { clientId: c(2), serviceId: sv(4), date: addDays(today, -7), time: "10:30", durationMin: 90, priceCents: 9000, paymentMethod: "pix", status: "concluido" },
    { clientId: c(3), serviceId: sv(2), date: addDays(today, -4), time: "15:30", durationMin: 90, priceCents: 0, paymentMethod: "pacote", status: "concluido" },
    { clientId: c(1), serviceId: sv(0), date: addDays(today, -3), time: "11:00", durationMin: 45, priceCents: 3500, paymentMethod: "dinheiro", status: "faltou" },
    { clientId: c(0), serviceId: sv(2), date: addDays(today, -2), time: "17:30", durationMin: 90, priceCents: 6500, paymentMethod: "pix", status: "concluido" },
    { clientId: c(6), serviceId: sv(0), date: addDays(today, -1), time: "09:30", durationMin: 45, priceCents: 3500, paymentMethod: "pix", status: "concluido" },
    { clientId: c(4), serviceId: sv(4), date: addDays(today, -1), time: "14:00", durationMin: 90, priceCents: 9000, paymentMethod: "cartao", status: "concluido" },
    // hoje
    { clientId: c(5), serviceId: sv(2), date: today, time: "09:00", durationMin: 90, priceCents: 6500, paymentMethod: "pix", status: "concluido" },
    { clientId: c(2), serviceId: sv(5), date: today, time: "11:00", durationMin: 60, priceCents: 7000, paymentMethod: "pix", status: "confirmado" },
    { clientId: c(3), serviceId: sv(2), date: today, time: "14:00", durationMin: 90, priceCents: 0, paymentMethod: "pacote", status: "confirmado" },
    { clientId: c(0), serviceId: sv(0), date: today, time: "16:30", durationMin: 45, priceCents: 3500, paymentMethod: "dinheiro", status: "pendente" },
    // próximos dias
    { clientId: c(1), serviceId: sv(2), date: addDays(today, 1), time: "10:00", durationMin: 90, priceCents: 6500, paymentMethod: "pix", status: "confirmado" },
    { clientId: c(6), serviceId: sv(3), date: addDays(today, 1), time: "14:30", durationMin: 120, priceCents: 15000, paymentMethod: "cartao", status: "confirmado" },
    { clientId: c(4), serviceId: sv(5), date: addDays(today, 2), time: "09:30", durationMin: 60, priceCents: 7000, paymentMethod: "pix", status: "pendente" },
    { clientId: c(2), serviceId: sv(4), date: addDays(today, 3), time: "15:00", durationMin: 90, priceCents: 9000, paymentMethod: "pix", status: "confirmado" },
    { clientId: c(5), serviceId: sv(2), date: addDays(today, 5), time: "09:00", durationMin: 90, priceCents: 6500, paymentMethod: "pix", status: "confirmado" },
  ];
  await db.insert(schema.appointments).values(appts);
  await db.insert(schema.expenses).values([
    { description: "Esmaltes e bases (reposição)", amountCents: 12800, date: addDays(today, -10), category: "Materiais" },
    { description: "Lixas, palitos e algodão", amountCents: 4600, date: addDays(today, -6), category: "Materiais" },
    { description: "Gel construtor + tips", amountCents: 18900, date: addDays(today, -15), category: "Materiais" },
    { description: "Internet do espaço", amountCents: 9990, date: addDays(today, -5), category: "Fixas" },
    { description: "Anúncio no Instagram", amountCents: 5000, date: addDays(today, -3), category: "Divulgação" },
  ]);
  await db.insert(schema.clientPackages).values([
    { clientId: c(3), serviceName: "Pacote mensal mão + pé", totalSessions: 4, usedSessions: 2, priceCents: 22000 },
    { clientId: c(0), serviceName: "Pacote esmaltação em gel (4 sessões)", totalSessions: 4, usedSessions: 1, priceCents: 24000 },
    { clientId: c(5), serviceName: "Pacote fidelidade mão simples (5 sessões)", totalSessions: 5, usedSessions: 5, priceCents: 15000 },
  ]);
  await db.insert(schema.settings).values({
    id: 1, ownerName: "Gabi", spaceName: "Espaço Gabi Nails", city: "Montes Claros - MG",
    instagram: "@gabinails.exemplo", whatsapp: "(38) 99999-0000", theme: "framboesa", baseUrl: "",
  }).onConflictDoNothing();
}

export const Actions = {
  getState: defineAction({
    description: "Carrega clientes, serviços, atendimentos, despesas, pacotes e personalização da agenda.",
    request: z.object({}),
    response: z.object({
      today: z.string(),
      clients: z.array(clientOut),
      services: z.array(serviceOut),
      appointments: z.array(appointmentOut),
      expenses: z.array(expenseOut),
      packages: z.array(packageOut),
      settings: settingsOut,
    }),
    async handler(ctx) {
      return loadState(ctx);
    },
  }),

  seedDemo: defineAction({
    description: "Popula a demonstração com dados fictícios apenas se a agenda estiver vazia.",
    request: z.object({}),
    response: z.object({ seeded: z.boolean() }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const existing = await db.select().from(schema.clients).limit(1);
      if (existing.length > 0) return { seeded: false };
      await seed(ctx);
      ctx.invalidateQueries();
      return { seeded: true };
    },
  }),

  restoreDemo: defineAction({
    description: "Apaga tudo e restaura os dados fictícios originais da demonstração.",
    request: z.object({}),
    response: okResponse,
    async handler(ctx): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      await db.batch([
        db.delete(schema.appointments),
        db.delete(schema.clientPackages),
        db.delete(schema.expenses),
        db.delete(schema.clients),
        db.delete(schema.services),
        db.delete(schema.settings),
      ]);
      await seed(ctx);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  saveClient: defineAction({
    description: "Cadastra ou atualiza uma cliente com WhatsApp, aniversário e preferências.",
    request: z.object({
      id: z.number().int().positive().optional(),
      name: z.string().trim().min(1, "Informe o nome da cliente.").max(80),
      whatsapp: z.string().trim().max(30).default(""),
      birthday: z.string().max(10).default(""),
      nailFormat: z.string().trim().max(60).default(""),
      favoriteColors: z.string().trim().max(120).default(""),
      allergy: z.string().trim().max(160).default(""),
      notes: z.string().trim().max(300).default(""),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const values = {
        name: args.name, whatsapp: args.whatsapp,
        birthday: dateRe.test(args.birthday) ? args.birthday : "",
        nailFormat: args.nailFormat, favoriteColors: args.favoriteColors,
        allergy: args.allergy, notes: args.notes,
      };
      if (args.id) {
        await db.update(schema.clients).set(values).where(eq(schema.clients.id, args.id));
        ctx.invalidateQueries();
        return { id: args.id };
      }
      const [row] = await db.insert(schema.clients).values(values).returning();
      ctx.invalidateQueries();
      return { id: row?.id ?? 0 };
    },
  }),

  deleteClient: defineAction({
    description: "Exclui uma cliente e seus pacotes (atendimentos antigos são mantidos no histórico financeiro).",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      await db.batch([
        db.delete(schema.clientPackages).where(eq(schema.clientPackages.clientId, args.id)),
        db.delete(schema.clients).where(eq(schema.clients.id, args.id)),
      ]);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  saveService: defineAction({
    description: "Cadastra ou atualiza um serviço do catálogo com preço, duração e opção de pacote.",
    request: z.object({
      id: z.number().int().positive().optional(),
      name: z.string().trim().min(1, "Informe o nome do serviço.").max(80),
      priceCents: z.number().int().min(0).max(10000000),
      durationMin: z.number().int().min(5).max(600),
      active: z.boolean().default(true),
      isPackage: z.boolean().default(false),
      sessions: z.number().int().min(1).max(50).default(1),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const values = {
        name: args.name, priceCents: args.priceCents, durationMin: args.durationMin,
        active: args.active ? 1 : 0, isPackage: args.isPackage ? 1 : 0,
        sessions: args.isPackage ? args.sessions : 1,
      };
      if (args.id) {
        await db.update(schema.services).set(values).where(eq(schema.services.id, args.id));
        ctx.invalidateQueries();
        return { id: args.id };
      }
      const [row] = await db.insert(schema.services).values(values).returning();
      ctx.invalidateQueries();
      return { id: row?.id ?? 0 };
    },
  }),

  deleteService: defineAction({
    description: "Exclui um serviço do catálogo.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      await ctx.db<typeof schema>().delete(schema.services).where(eq(schema.services.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  saveAppointment: defineAction({
    description: "Agenda ou remarca um atendimento, bloqueando conflito de horário com outro atendimento ativo.",
    request: z.object({
      id: z.number().int().positive().optional(),
      clientId: z.number().int().positive(),
      serviceId: z.number().int().positive(),
      date: z.string().regex(dateRe, "Data inválida."),
      time: z.string().regex(timeRe, "Hora inválida."),
      durationMin: z.number().int().min(5).max(600),
      priceCents: z.number().int().min(0).max(10000000),
      paymentMethod: paymentEnum,
      status: statusEnum,
      notes: z.string().trim().max(300).default(""),
    }),
    response: z.object({ ok: z.boolean(), id: z.number().nullable(), conflict: z.string().nullable() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      if (args.status !== "cancelado" && args.status !== "faltou") {
        const sameDay = await db.select().from(schema.appointments)
          .where(eq(schema.appointments.date, args.date));
        const start = toMinutes(args.time);
        const end = start + args.durationMin;
        for (const other of sameDay) {
          if (args.id && other.id === args.id) continue;
          if (other.status === "cancelado" || other.status === "faltou") continue;
          const oStart = toMinutes(other.time);
          const oEnd = oStart + other.durationMin;
          if (start < oEnd && oStart < end) {
            const [client] = await db.select().from(schema.clients).where(eq(schema.clients.id, other.clientId));
            const endTime = `${String(Math.floor(oEnd / 60)).padStart(2, "0")}:${String(oEnd % 60).padStart(2, "0")}`;
            return {
              ok: false, id: null,
              conflict: `Conflito de horário: ${client?.name ?? "outra cliente"} já está agendada das ${other.time} às ${endTime} nesse dia. Escolha outro horário ou remarque o atendimento dela.`,
            };
          }
        }
      }
      const values = {
        clientId: args.clientId, serviceId: args.serviceId, date: args.date, time: args.time,
        durationMin: args.durationMin, priceCents: args.priceCents,
        paymentMethod: args.paymentMethod, status: args.status, notes: args.notes,
      };
      if (args.id) {
        await db.update(schema.appointments).set(values).where(eq(schema.appointments.id, args.id));
        ctx.invalidateQueries();
        return { ok: true, id: args.id, conflict: null };
      }
      const [row] = await db.insert(schema.appointments).values(values).returning();
      ctx.invalidateQueries();
      return { ok: true, id: row?.id ?? null, conflict: null };
    },
  }),

  setAppointmentStatus: defineAction({
    description: "Altera o status de um atendimento (confirmado, pendente, concluído, cancelado ou faltou).",
    request: z.object({ id: z.number().int().positive(), status: statusEnum }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      await ctx.db<typeof schema>().update(schema.appointments)
        .set({ status: args.status }).where(eq(schema.appointments.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  deleteAppointment: defineAction({
    description: "Exclui um atendimento da agenda.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      await ctx.db<typeof schema>().delete(schema.appointments).where(eq(schema.appointments.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  saveExpense: defineAction({
    description: "Lança ou atualiza uma despesa simples do espaço.",
    request: z.object({
      id: z.number().int().positive().optional(),
      description: z.string().trim().min(1, "Descreva a despesa.").max(100),
      amountCents: z.number().int().min(1).max(10000000),
      date: z.string().regex(dateRe, "Data inválida."),
      category: z.string().trim().min(1).max(40).default("Materiais"),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const values = { description: args.description, amountCents: args.amountCents, date: args.date, category: args.category };
      if (args.id) {
        await db.update(schema.expenses).set(values).where(eq(schema.expenses.id, args.id));
        ctx.invalidateQueries();
        return { id: args.id };
      }
      const [row] = await db.insert(schema.expenses).values(values).returning();
      ctx.invalidateQueries();
      return { id: row?.id ?? 0 };
    },
  }),

  deleteExpense: defineAction({
    description: "Exclui uma despesa lançada.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      await ctx.db<typeof schema>().delete(schema.expenses).where(eq(schema.expenses.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  savePackage: defineAction({
    description: "Registra um pacote/fidelidade de sessões para uma cliente.",
    request: z.object({
      id: z.number().int().positive().optional(),
      clientId: z.number().int().positive(),
      serviceName: z.string().trim().min(1).max(100),
      totalSessions: z.number().int().min(1).max(50),
      usedSessions: z.number().int().min(0).max(50).default(0),
      priceCents: z.number().int().min(0).max(10000000).default(0),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const values = {
        clientId: args.clientId, serviceName: args.serviceName,
        totalSessions: args.totalSessions,
        usedSessions: Math.min(args.usedSessions, args.totalSessions),
        priceCents: args.priceCents,
      };
      if (args.id) {
        await db.update(schema.clientPackages).set(values).where(eq(schema.clientPackages.id, args.id));
        ctx.invalidateQueries();
        return { id: args.id };
      }
      const [row] = await db.insert(schema.clientPackages).values(values).returning();
      ctx.invalidateQueries();
      return { id: row?.id ?? 0 };
    },
  }),

  usePackageSession: defineAction({
    description: "Baixa ou devolve uma sessão do pacote de uma cliente.",
    request: z.object({ id: z.number().int().positive(), delta: z.number().int().min(-1).max(1) }),
    response: z.object({ usedSessions: z.number(), remaining: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [pkg] = await db.select().from(schema.clientPackages).where(eq(schema.clientPackages.id, args.id));
      if (!pkg) throw new Error("Pacote não encontrado.");
      const used = Math.max(0, Math.min(pkg.totalSessions, pkg.usedSessions + args.delta));
      await db.update(schema.clientPackages).set({ usedSessions: used }).where(eq(schema.clientPackages.id, args.id));
      ctx.invalidateQueries();
      return { usedSessions: used, remaining: pkg.totalSessions - used };
    },
  }),

  deletePackage: defineAction({
    description: "Exclui um pacote de sessões.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      await ctx.db<typeof schema>().delete(schema.clientPackages).where(eq(schema.clientPackages.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  saveSettings: defineAction({
    description: "Salva a personalização da demo: nome, espaço, cidade, Instagram, WhatsApp, cor e link público base.",
    request: z.object({
      ownerName: z.string().trim().max(60).default(""),
      spaceName: z.string().trim().max(80).default(""),
      city: z.string().trim().max(60).default(""),
      instagram: z.string().trim().max(60).default(""),
      whatsapp: z.string().trim().max(30).default(""),
      theme: z.string().trim().max(30).default("framboesa"),
      baseUrl: z.string().trim().max(500).default(""),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      await db.insert(schema.settings).values({ id: 1, ...args })
        .onConflictDoUpdate({ target: schema.settings.id, set: args });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),
} satisfies ActionsModule;
