import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
export const settings = sqliteTable("settings", {
  k: text("k").primaryKey(),
  v: text("v").notNull(),
});
export const dishes = sqliteTable("dishes", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  details: text("details").notNull(),
  price: integer("price").notNull(),
  photo: text("photo").notNull(),
  rev: integer("rev").notNull(),
});
export const bookings = sqliteTable("bookings", {
  id: text("id").primaryKey(),
  details: text("details").notNull(),
});
