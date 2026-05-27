import type { Response } from "express";

export async function defineRequest<T>(res: Response, callback: () => Promise<T>): Promise<void> {

  try {
    const data = await callback();
    if (data === null || data === undefined) {
      res.status(204).send()
      return
    }
    res.json(data)
  } catch (err) {
    const message = err instanceof Error ? err.message : "UNKNOWN";
    const status = message === "NOT_FOUND" ? 404 : 500;
    res.status(status).json({ message, timestamp: new Date().toISOString() });
  }
}
