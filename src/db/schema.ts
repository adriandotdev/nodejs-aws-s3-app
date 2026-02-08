import { pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

export const images = pgTable("images", {
	id: serial("id").primaryKey(),
	imageName: text("imageName").notNull().unique(),
	createdAt: timestamp("created_at").defaultNow(),
});
