import axios, { type AxiosInstance } from "axios";
import type {
  GameModel,
  GameListResult,
  RawgFilterItem,
  RawgScreenshot,
  RawgMovie,
} from "../models/game.model.ts";

export interface GameFilters {
  search?: string;
  genres?: string;
  platforms?: string;
  page?: number;
  page_size?: number;
}

interface RawgPagedResponse<T> {
  count: number;
  results: T[];
}

const GAME_CACHE_TTL_MS = 30 * 60 * 1000;
interface CacheEntry { game: GameModel; expiresAt: number }

let client: AxiosInstance | null = null;
let cachedGenres: RawgFilterItem[] | null = null;
let cachedPlatforms: RawgFilterItem[] | null = null;
const gameCache = new Map<number | string, CacheEntry>();

function getClient(): AxiosInstance {
  if (client) return client;
  const key = process.env.RAWG_KEY;
  if (!key) throw new Error("RAWG_KEY_MISSING");
  client = axios.create({
    baseURL: "https://api.rawg.io/api",
    params: { key },
    timeout: 10_000,
  });
  return client;
}

export class GameService {
  static priceFor(metacritic: number | null): number {
    if (metacritic === null) return 19.99;
    if (metacritic >= 85) return 59.99;
    if (metacritic >= 75) return 39.99;
    if (metacritic >= 60) return 29.99;
    return 19.99;
  }

  static decorate(game: GameModel): GameModel {
    return { ...game, price: GameService.priceFor(game.metacritic) };
  }

  private static async fetchGames(
    params?: Record<string, string | number>
  ): Promise<{ count: number; results: GameModel[] }> {
    try {
      const res = await getClient().get<RawgPagedResponse<GameModel>>("/games", { params });
      return { count: res.data.count, results: res.data.results };
    } catch {
      throw new Error("RAWG_FAILED");
    }
  }

  private static async fetchGameById(id: number | string): Promise<GameModel> {
    const cached = gameCache.get(id);
    if (cached && cached.expiresAt > Date.now()) return cached.game;

    try {
      const res = await getClient().get<GameModel>(`/games/${id}`);
      gameCache.set(id, { game: res.data, expiresAt: Date.now() + GAME_CACHE_TTL_MS });
      return res.data;
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 404) {
        throw new Error("NOT_FOUND");
      }
      throw new Error("RAWG_FAILED");
    }
  }

  private static async fetchGamesByIds(ids: number[]): Promise<GameModel[]> {
    const unique = Array.from(new Set(ids));
    const settled = await Promise.allSettled(unique.map((id) => GameService.fetchGameById(id)));
    return settled
      .filter((r): r is PromiseFulfilledResult<GameModel> => r.status === "fulfilled")
      .map((r) => r.value);
  }

  static async getAll(filters: GameFilters = {}): Promise<GameListResult> {
    const params: Record<string, string | number> = {};

    params["metacritic"] = "75,100";

    if (filters.search)    params["search"]           = filters.search;
    if (filters.genres)    params["genres"]           = filters.genres;
    if (filters.platforms) params["parent_platforms"] = filters.platforms;
    if (filters.page)      params["page"]             = filters.page;
    if (filters.page_size) params["page_size"]        = filters.page_size;

    const { count, results } = await GameService.fetchGames(params);
    return { count, results: results.map(GameService.decorate) };
  }

  static async getById(id: number | string): Promise<GameModel> {
    const game = await GameService.fetchGameById(id);
    return GameService.decorate(game);
  }

  static async getManyByIds(ids: number[]): Promise<GameModel[]> {
    const games = await GameService.fetchGamesByIds(ids);
    return games.map(GameService.decorate);
  }

  static async getSimilar(id: number | string): Promise<GameModel[]> {
    const numId  = Number(id);
    const LIMIT  = 6;

    const [seriesRes, game] = await Promise.all([
      getClient()
        .get<RawgPagedResponse<GameModel>>(`/games/${id}/game-series`, {
          params: { page_size: LIMIT },
        })
        .catch(() => null),
      GameService.fetchGameById(id),
    ]);

    const seriesGames = (seriesRes?.data.results ?? [])
      .filter((g) => g.id !== numId && g.metacritic !== null && g.metacritic >= 75)
      .map(GameService.decorate);

    if (seriesGames.length >= LIMIT) return seriesGames.slice(0, LIMIT);

    if (!game.genres?.length) return seriesGames;

    const seriesIds  = new Set(seriesGames.map((g) => g.id));
    const genrePool  = game.genres.slice(0, 2);
    const slug       = genrePool[Math.floor(Math.random() * genrePool.length)]!.slug;

    const { results } = await GameService.fetchGames({
      genres:     slug,
      metacritic: "75,100",
      ordering:   "-rating",
      page_size:  20,
    });

    const fillPool = results
      .filter((g) => g.id !== numId && !seriesIds.has(g.id))
      .map(GameService.decorate);

    for (let i = fillPool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [fillPool[i], fillPool[j]] = [fillPool[j]!, fillPool[i]!];
    }

    return [...seriesGames, ...fillPool].slice(0, LIMIT);
  }

  static async getScreenshots(id: number | string): Promise<RawgScreenshot[]> {
    try {
      const res = await getClient().get<RawgPagedResponse<RawgScreenshot>>(
        `/games/${id}/screenshots`
      );
      return res.data.results.map(({ id, image }) => ({ id, image }));
    } catch {
      throw new Error("RAWG_FAILED");
    }
  }

  static async getMovies(id: number | string): Promise<RawgMovie[]> {
    try {
      const res = await getClient().get<RawgPagedResponse<RawgMovie>>(
        `/games/${id}/movies`
      );
      return res.data.results;
    } catch {
      throw new Error("RAWG_FAILED");
    }
  }

  static async getGenres(): Promise<RawgFilterItem[]> {
    if (cachedGenres) return cachedGenres;
    try {
      const res = await getClient().get<RawgPagedResponse<RawgFilterItem>>("/genres", {
        params: { page_size: 40 },
      });
      cachedGenres = res.data.results.map(({ id, name, slug }) => ({ id, name, slug }));
      return cachedGenres;
    } catch {
      throw new Error("RAWG_FAILED");
    }
  }

  static async getPlatforms(): Promise<RawgFilterItem[]> {
    if (cachedPlatforms) return cachedPlatforms;
    try {
      const res = await getClient().get<RawgPagedResponse<RawgFilterItem>>(
        "/platforms/lists/parents",
        { params: { page_size: 20 } }
      );
      cachedPlatforms = res.data.results.map(({ id, name, slug }) => ({ id, name, slug }));
      return cachedPlatforms;
    } catch {
      throw new Error("RAWG_FAILED");
    }
  }
}
