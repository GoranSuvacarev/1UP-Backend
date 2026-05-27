import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from "typeorm";

export type Gender = "M" | "F" | "O";

@Entity({ name: "user" })
export class User {
  @PrimaryGeneratedColumn({ name: "user_id" })
  userId!: number;

  @Column({ name: "first_name", type: "varchar", length: 100 })
  firstName!: string;

  @Column({ name: "last_name", type: "varchar", length: 100 })
  lastName!: string;

  @Column({ type: "enum", enum: ["M", "F", "O"] })
  gender!: Gender;

  @Index({ unique: true })
  @Column({ type: "varchar", length: 191 })
  email!: string;

  @Column({ name: "password_hash", type: "varchar", length: 255 })
  passwordHash!: string;

  @CreateDateColumn({ name: "created_at" })
  createdAt!: Date;

  @Column({ name: "favorite_genre", type: "varchar", length: 100, nullable: true, default: null })
  favoriteGenre!: string | null;

  @DeleteDateColumn({ name: "deleted_at" })
  deletedAt!: Date | null;
}
