import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { IsNull } from "typeorm";
import type { NextFunction, Request, Response } from "express";
import { AppDataSource } from "../db.ts";
import { User, type Gender } from "../entities/User.ts";

const repo = AppDataSource.getRepository(User);

const ACCESS_TTL = "1h";
const REFRESH_TTL = "7d";

const AUTH_WHITELIST: ReadonlyArray<{ method: string; path: string }> = [
  { method: "POST", path: "/api/user/signup" },
  { method: "POST", path: "/api/user/login" },
  { method: "POST", path: "/api/user/refresh" },
  { method: "GET", path: "/api/game/genres" },
];

export interface SignupDto {
  firstName: string;
  lastName: string;
  gender: Gender;
  email: string;
  password: string;
  favoriteGenre?: string | null;
}

export interface LoginDto {
  email: string;
  password: string;
}

declare global {
  namespace Express {
    interface UserPayload {
      email: string;
    }
    interface Request {
      user?: UserPayload;
    }
  }
}

function secret(): string {
  const s = process.env.JWT_SECRET;
  if (!s) throw new Error("JWT_SECRET_MISSING");
  return s;
}

function signAccess(email: string): string {
  return jwt.sign({ email, type: "access" }, secret(), { expiresIn: ACCESS_TTL });
}

function signRefresh(email: string): string {
  return jwt.sign({ email, type: "refresh" }, secret(), { expiresIn: REFRESH_TTL });
}

export class UserService {
  static async signup(dto: SignupDto): Promise<{ email: string }> {
    if (!dto.email || !dto.password) throw new Error("BAD_REQUEST");
    const existing = await repo.findOne({
      where: { email: dto.email, deletedAt: IsNull() },
    });
    if (existing) throw new Error("EMAIL_TAKEN");
    const passwordHash = await bcrypt.hash(dto.password, 10);
    const user = repo.create({
      firstName: dto.firstName,
      lastName: dto.lastName,
      gender: dto.gender,
      email: dto.email,
      passwordHash,
      favoriteGenre: dto.favoriteGenre || null,
    });
    await repo.save(user);
    return { email: user.email };
  }

  static async login(
    dto: LoginDto
  ): Promise<{ access: string; refresh: string; email: string }> {
    const user = await UserService.getUserByEmail(dto.email);
    const ok = await bcrypt.compare(dto.password, user.passwordHash);
    if (!ok) throw new Error("BAD_CREDENTIALS");
    return {
      access: signAccess(user.email),
      refresh: signRefresh(user.email),
      email: user.email,
    };
  }

  static async refresh(
    refreshToken: string
  ): Promise<{ access: string; refresh: string; email: string }> {
    let payload: jwt.JwtPayload;
    try {
      payload = jwt.verify(refreshToken, secret()) as jwt.JwtPayload;
    } catch {
      throw new Error("BAD_TOKEN");
    }
    if (payload.type !== "refresh" || typeof payload.email !== "string") {
      throw new Error("BAD_TOKEN");
    }
    const user = await UserService.getUserByEmail(payload.email);
    return {
      access: signAccess(user.email),
      refresh: signRefresh(user.email),
      email: user.email,
    };
  }

  static async getUserByEmail(email: string): Promise<User> {
    const user = await repo.findOne({
      where: { email, deletedAt: IsNull() },
    });
    if (!user) throw new Error("NOT_FOUND");
    return user;
  }

  static stripHash(user: User): Omit<User, "passwordHash"> {
    const { passwordHash: _ignored, ...safe } = user;
    return safe;
  }

  static async updateDetails(
    email: string,
    patch: Partial<Pick<User, "firstName" | "lastName" | "gender" | "favoriteGenre">>
  ): Promise<User> {
    const user = await UserService.getUserByEmail(email);
    if (patch.firstName     !== undefined) user.firstName     = patch.firstName;
    if (patch.lastName      !== undefined) user.lastName      = patch.lastName;
    if (patch.gender        !== undefined) user.gender        = patch.gender;
    if (patch.favoriteGenre !== undefined) user.favoriteGenre = patch.favoriteGenre;
    return repo.save(user);
  }

  static async updatePassword(
    email: string,
    oldPassword: string,
    newPassword: string
  ): Promise<{ email: string }> {
    if (!newPassword) throw new Error("BAD_REQUEST");
    const user = await UserService.getUserByEmail(email);
    const ok = await bcrypt.compare(oldPassword, user.passwordHash);
    if (!ok) throw new Error("BAD_CREDENTIALS");
    user.passwordHash = await bcrypt.hash(newPassword, 10);
    await repo.save(user);
    return { email: user.email };
  }

  static validateToken(req: Request, res: Response, next: NextFunction): void {
    if (
      AUTH_WHITELIST.some(
        (w) => w.method === req.method && w.path === req.path
      )
    ) {
      next();
      return;
    }
    const header = req.headers.authorization;
    if (!header || !header.startsWith("Bearer ")) {
      res.status(401).json({ message: "NO_TOKEN", timestamp: new Date().toISOString() });
      return;
    }
    const token = header.slice("Bearer ".length);
    try {
      const payload = jwt.verify(token, secret()) as jwt.JwtPayload;
      if (payload.type !== "access" || typeof payload.email !== "string") {
        res
          .status(403)
          .json({ message: "BAD_TOKEN", timestamp: new Date().toISOString() });
        return;
      }
      req.user = { email: payload.email };
      next();
    } catch {
      res
        .status(403)
        .json({ message: "BAD_TOKEN", timestamp: new Date().toISOString() });
    }
  }
}
