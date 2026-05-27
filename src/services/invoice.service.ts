import { randomUUIDv7 } from "bun";
import { In, IsNull, Not } from "typeorm";
import { AppDataSource } from "../db.ts";
import { Invoice } from "../entities/Invoice.ts";
import { InvoiceItem } from "../entities/InvoiceItem.ts";
import { UserService } from "./user.service.ts";
import { GameService } from "./game.service.ts";

const invoiceRepo = AppDataSource.getRepository(Invoice);
const invoiceItemRepo = AppDataSource.getRepository(InvoiceItem);

async function attachGames(items: InvoiceItem[]): Promise<InvoiceItem[]> {
  if (items.length === 0) return items;
  const games = await GameService.getManyByIds(items.map((i) => i.rawgGameId));
  const byId = new Map(games.map((g) => [g.id, g]));
  for (const item of items) {
    // @ts-ignore
    item.pricePerItem = Number(item.pricePerItem);
    // @ts-ignore
    item.game = byId.get(item.rawgGameId) ?? null;
  }
  return items;
}

export class InvoiceService {

  private static async getUnpaidInvoice(email: string) {
    const user = await UserService.getUserByEmail(email);

    let unpaidInvoice = await invoiceRepo.findOneBy({
      userId: user.userId,
      pursId: IsNull(),
    });
    if (unpaidInvoice == null) {
      unpaidInvoice = await invoiceRepo.save(
        invoiceRepo.create({ userId: user.userId })
      );
    }
    return unpaidInvoice;
  }

  static async getCart(email: string) {
    const unpaidInvoice = await this.getUnpaidInvoice(email);

    const items = await invoiceItemRepo.find({
      where: { invoiceId: unpaidInvoice.invoiceId, deletedAt: IsNull() },
      order: { invoiceItemId: "ASC" },
    });

    unpaidInvoice.items = await attachGames(items);
    return unpaidInvoice;
  }

  static async getCartGameIds(email: string): Promise<number[]> {
    const user = await UserService.getUserByEmail(email);

    const cart = await invoiceRepo.findOne({
      where: { userId: user.userId, pursId: IsNull() },
      select: { invoiceId: true },
    });
    if (cart == null) return [];

    const items = await invoiceItemRepo.find({
      where: { invoiceId: cart.invoiceId, deletedAt: IsNull() },
      select: { rawgGameId: true },
    });
    return items.map((i) => i.rawgGameId);
  }

  static async getOwnedGameIds(email: string): Promise<number[]> {
    const user = await UserService.getUserByEmail(email);

    const paidInvoices = await invoiceRepo.find({
      where: { userId: user.userId, pursId: Not(IsNull()) },
      select: { invoiceId: true },
    });
    if (paidInvoices.length === 0) return [];

    const ids = paidInvoices.map((i) => i.invoiceId);
    const items = await invoiceItemRepo.find({
      where: { invoiceId: In(ids), deletedAt: IsNull() },
      select: { rawgGameId: true },
    });
    return Array.from(new Set(items.map((i) => i.rawgGameId)));
  }

  static async addToCart(email: string, rawgGameId: number) {
    if (!Number.isFinite(rawgGameId)) throw new Error("BAD_REQUEST");

    const owned = await this.getOwnedGameIds(email);
    if (owned.includes(rawgGameId)) throw new Error("ALREADY_OWNED");

    const game = await GameService.getById(rawgGameId);
    const unpaidInvoice = await this.getUnpaidInvoice(email);

    const existing = await invoiceItemRepo.findOneBy({
      invoiceId: unpaidInvoice.invoiceId,
      rawgGameId: game.id,
      deletedAt: IsNull(),
    });
    if (existing != null) throw new Error("ALREADY_IN_CART");

    await invoiceItemRepo.save(
      invoiceItemRepo.create({
        invoiceId: unpaidInvoice.invoiceId,
        rawgGameId: game.id,
        pricePerItem: game.price.toFixed(2),
        count: 1,
      })
    );

    return this.getCart(email);
  }

  static async removeItem(email: string, invoiceItemId: number) {
    const unpaidInvoice = await this.getUnpaidInvoice(email);
    const item = await invoiceItemRepo.findOneByOrFail({
      invoiceItemId,
      invoiceId: unpaidInvoice.invoiceId,
      deletedAt: IsNull(),
    });

    await invoiceItemRepo.softRemove(item);
    return this.getCart(email);
  }

  static async payInvoice(email: string) {
    const user = await UserService.getUserByEmail(email);

    const unpaidInvoice = await invoiceRepo.findOneBy({
      userId: user.userId,
      pursId: IsNull(),
    });
    if (unpaidInvoice == null) throw new Error("CART_EMPTY");

    const items = await invoiceItemRepo.find({
      where: { invoiceId: unpaidInvoice.invoiceId, deletedAt: IsNull() },
    });
    if (items.length === 0) throw new Error("CART_EMPTY");

    const games = await GameService.getManyByIds(items.map((i) => i.rawgGameId));
    const byId = new Map(games.map((g) => [g.id, g]));
    for (const item of items) {
      const fresh = byId.get(item.rawgGameId);
      if (!fresh) throw new Error("GAME_UNAVAILABLE");
      item.pricePerItem = fresh.price.toFixed(2);
    }
    await invoiceItemRepo.save(items);

    unpaidInvoice.pursId = randomUUIDv7();
    unpaidInvoice.pursCounter = `${new Date().getFullYear()}/${Date.now()}`;
    unpaidInvoice.pursTime = new Date();
    await invoiceRepo.save(unpaidInvoice);

    return this.getInvoiceDetails(unpaidInvoice.invoiceId, email);
  }

  static async getInvoiceDetails(invoiceId: number, email: string) {
    const user = await UserService.getUserByEmail(email);

    const invoice = await invoiceRepo.findOneBy({
      invoiceId,
      userId: user.userId,
    });
    if (invoice == null) throw new Error("NOT_FOUND");

    const items = await invoiceItemRepo.find({
      where: { invoiceId: invoice.invoiceId, deletedAt: IsNull() },
      order: { invoiceItemId: "ASC" },
    });

    invoice.items = await attachGames(items);
    // @ts-ignore
    invoice.user = {
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
    };
    return invoice;
  }

  static async getPaidInvoicesForUser(email: string) {
    const user = await UserService.getUserByEmail(email);

    const invoices = await invoiceRepo.find({
      where: { userId: user.userId, pursId: Not(IsNull()) },
      order: { pursTime: "DESC" },
    });
    if (invoices.length === 0) return [];

    const invoiceIds = invoices.map((i) => i.invoiceId);
    const items = await invoiceItemRepo.find({
      where: { invoiceId: In(invoiceIds), deletedAt: IsNull() },
    });
    await attachGames(items);

    const byInvoice = new Map<number, InvoiceItem[]>();
    for (const item of items) {
      const list = byInvoice.get(item.invoiceId) ?? [];
      list.push(item);
      byInvoice.set(item.invoiceId, list);
    }

    for (const invoice of invoices) {
      invoice.items = byInvoice.get(invoice.invoiceId) ?? [];
    }
    return invoices;
  }
}
