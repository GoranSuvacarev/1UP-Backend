import { Router } from "express";
import { defineRequest } from "../utils.ts";
import { InvoiceService } from "../services/invoice.service.ts";

export const InvoiceRoute = Router();

InvoiceRoute.get("/owned-ids", async (req: any, res) => {
  await defineRequest(res, async () => {
    return await InvoiceService.getOwnedGameIds(req.user.email);
  });
});

InvoiceRoute.get("/cart-game-ids", async (req: any, res) => {
  await defineRequest(res, async () => {
    return await InvoiceService.getCartGameIds(req.user.email);
  });
});

InvoiceRoute.get("/cart", async (req: any, res) => {
  await defineRequest(res, async () => {
    return await InvoiceService.getCart(req.user.email);
  });
});

InvoiceRoute.put("/cart/add/:id", async (req: any, res) => {
  await defineRequest(res, async () => {
    const rawgGameId = Number(req.params.id);
    return await InvoiceService.addToCart(req.user.email, rawgGameId);
  });
});

InvoiceRoute.delete("/cart/:id", async (req: any, res) => {
  await defineRequest(res, async () => {
    const invoiceItemId = Number(req.params.id);
    return await InvoiceService.removeItem(req.user.email, invoiceItemId);
  });
});

InvoiceRoute.put("/pay", async (req: any, res) => {
  await defineRequest(res, async () => {
    return await InvoiceService.payInvoice(req.user.email);
  });
});

InvoiceRoute.get("/:id", async (req: any, res) => {
  await defineRequest(res, async () => {
    const invoiceId = Number(req.params.id);
    return await InvoiceService.getInvoiceDetails(invoiceId, req.user.email);
  });
});
