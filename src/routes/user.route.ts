import { Router } from "express";
import { defineRequest } from "../utils.ts";
import { UserService } from "../services/user.service.ts";
import { InvoiceService } from "../services/invoice.service.ts";

export const UserRoute = Router();

UserRoute.post("/signup", async (req, res) => {
  await defineRequest(res, async () => {
    return await UserService.signup(req.body);
  });
});

UserRoute.post("/login", async (req, res) => {
  await defineRequest(res, async () => {
    return await UserService.login(req.body);
  });
});

UserRoute.post("/refresh", async (req, res) => {
  await defineRequest(res, async () => {
    const auth = req.headers["authorization"];
    const token = auth && auth.startsWith("Bearer ") ? auth.slice("Bearer ".length) : undefined;
    if (token == undefined) {
      throw new Error("NO_TOKEN");
    }
    return await UserService.refresh(token);
  });
});

UserRoute.get("/me", async (req: any, res) => {
  await defineRequest(res, async () => {
    const email = req.user.email;
    return UserService.stripHash(await UserService.getUserByEmail(email));
  });
});

UserRoute.get("/profile", async (req: any, res) => {
  await defineRequest(res, async () => {
    const email = req.user.email;
    const user = await UserService.getUserByEmail(email);
    const invoices = await InvoiceService.getPaidInvoicesForUser(email);
    return { user: UserService.stripHash(user), invoices };
  });
});

UserRoute.put("/details", async (req: any, res) => {
  await defineRequest(res, async () => {
    const email = req.user.email;
    return UserService.stripHash(await UserService.updateDetails(email, req.body));
  });
});

UserRoute.put("/password", async (req: any, res) => {
  await defineRequest(res, async () => {
    const email = req.user.email;
    return await UserService.updatePassword(email, req.body.oldPassword, req.body.newPassword);
  });
});
