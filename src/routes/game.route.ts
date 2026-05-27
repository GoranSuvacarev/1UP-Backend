import { Router } from "express";
import { defineRequest } from "../utils.ts";
import { GameService, type GameFilters } from "../services/game.service.ts";

export const GameRoute = Router();

GameRoute.get("/genres", async (_req, res) => {
  await defineRequest(res, async () => {
    return await GameService.getGenres();
  });
});

GameRoute.get("/platforms", async (_req, res) => {
  await defineRequest(res, async () => {
    return await GameService.getPlatforms();
  });
});

GameRoute.get("/", async (req, res) => {
  await defineRequest(res, async () => {
    const q = req.query as Record<string, string>;
    const filters: GameFilters = {
      search:    q["search"]    || undefined,
      genres:    q["genres"]    || undefined,
      platforms: q["platforms"] || undefined,
      page:      q["page"]      ? Number(q["page"])      : undefined,
      page_size: q["page_size"] ? Number(q["page_size"]) : undefined,
    };
    return await GameService.getAll(filters);
  });
});

GameRoute.get("/:id", async (req, res) => {
  await defineRequest(res, async () => {
    return await GameService.getById(req.params.id!);
  });
});

GameRoute.get("/:id/similar", async (req, res) => {
  await defineRequest(res, async () => {
    return await GameService.getSimilar(req.params.id!);
  });
});

GameRoute.get("/:id/screenshots", async (req, res) => {
  await defineRequest(res, async () => {
    return await GameService.getScreenshots(req.params.id!);
  });
});

GameRoute.get("/:id/movies", async (req, res) => {
  await defineRequest(res, async () => {
    return await GameService.getMovies(req.params.id!);
  });
});
