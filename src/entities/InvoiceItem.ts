import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from "typeorm";
import { Invoice } from "./Invoice.ts";

@Entity({ name: "invoice_item" })
export class InvoiceItem {
  @PrimaryGeneratedColumn({ name: "invoice_item_id" })
  invoiceItemId!: number;

  @Column({ name: "invoice_id", type: "int" })
  invoiceId!: number;

  @ManyToOne(() => Invoice, (invoice) => invoice.items)
  @JoinColumn({ name: "invoice_id" })
  invoice!: Invoice;

  @Column({ name: "rawg_game_id", type: "int" })
  rawgGameId!: number;

  @Column({ name: "price_per_item", type: "decimal", precision: 10, scale: 2 })
  pricePerItem!: string;

  @Column({ type: "int", nullable: true })
  count!: number | null;

  @CreateDateColumn({ name: "created_at" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", nullable: true })
  updatedAt!: Date | null;

  @DeleteDateColumn({ name: "deleted_at" })
  deletedAt!: Date | null;
}
