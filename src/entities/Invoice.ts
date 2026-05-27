import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from "typeorm";
import { User } from "./User.ts";
import { InvoiceItem } from "./InvoiceItem.ts";

@Entity({ name: "invoice" })
export class Invoice {
  @PrimaryGeneratedColumn({ name: "invoice_id" })
  invoiceId!: number;

  @Column({ name: "user_id", type: "int" })
  userId!: number;

  @ManyToOne(() => User)
  @JoinColumn({ name: "user_id" })
  user!: User;

  @Column({ name: "purs_id", type: "varchar", length: 36, nullable: true })
  pursId!: string | null;

  @Column({ name: "purs_counter", type: "varchar", length: 255, nullable: true })
  pursCounter!: string | null;

  @Column({ name: "purs_time", type: "datetime", nullable: true })
  pursTime!: Date | null;

  @CreateDateColumn({ name: "created_at" })
  createdAt!: Date;

  @OneToMany(() => InvoiceItem, (item) => item.invoice)
  items!: InvoiceItem[];
}
