import "reflect-metadata";
import { DataSource } from "typeorm";
import { User } from "./entities/User.ts";
import { Invoice } from "./entities/Invoice.ts";
import { InvoiceItem } from "./entities/InvoiceItem.ts";

export const AppDataSource = new DataSource({
  type: "mysql",
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  username: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  synchronize: true,
  logging: false,
  entities: [User, Invoice, InvoiceItem],
});
