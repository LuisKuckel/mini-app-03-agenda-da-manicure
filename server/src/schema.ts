import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const clients = sqliteTable("clients", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  whatsapp: text("whatsapp").notNull().default(""),
  birthday: text("birthday").notNull().default(""), // YYYY-MM-DD ou ""
  nailFormat: text("nail_format").notNull().default(""),
  favoriteColors: text("favorite_colors").notNull().default(""),
  allergy: text("allergy").notNull().default(""),
  notes: text("notes").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const services = sqliteTable("services", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  priceCents: integer("price_cents").notNull().default(0),
  durationMin: integer("duration_min").notNull().default(60),
  active: integer("active").notNull().default(1),
  isPackage: integer("is_package").notNull().default(0),
  sessions: integer("sessions").notNull().default(1),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const appointments = sqliteTable("appointments", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  clientId: integer("client_id").notNull(),
  serviceId: integer("service_id").notNull(),
  date: text("date").notNull(), // YYYY-MM-DD
  time: text("time").notNull(), // HH:MM
  durationMin: integer("duration_min").notNull().default(60),
  priceCents: integer("price_cents").notNull().default(0),
  paymentMethod: text("payment_method", { enum: ["pix", "cartao", "dinheiro", "pacote"] }).notNull().default("pix"),
  status: text("status", { enum: ["confirmado", "pendente", "concluido", "cancelado", "faltou"] }).notNull().default("confirmado"),
  notes: text("notes").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const expenses = sqliteTable("expenses", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  description: text("description").notNull(),
  amountCents: integer("amount_cents").notNull().default(0),
  date: text("date").notNull(),
  category: text("category").notNull().default("Materiais"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const clientPackages = sqliteTable("client_packages", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  clientId: integer("client_id").notNull(),
  serviceName: text("service_name").notNull(),
  totalSessions: integer("total_sessions").notNull().default(4),
  usedSessions: integer("used_sessions").notNull().default(0),
  priceCents: integer("price_cents").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const settings = sqliteTable("settings", {
  id: integer("id").primaryKey(),
  ownerName: text("owner_name").notNull().default(""),
  spaceName: text("space_name").notNull().default(""),
  city: text("city").notNull().default(""),
  instagram: text("instagram").notNull().default(""),
  whatsapp: text("whatsapp").notNull().default(""),
  theme: text("theme").notNull().default("framboesa"),
  baseUrl: text("base_url").notNull().default(""),
});
