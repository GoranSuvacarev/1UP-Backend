export interface RawgGenre {
  id: number;
  name: string;
  slug: string;
}

export interface RawgPlatformRef {
  platform: {
    id: number;
    name: string;
    slug: string;
  };
}

export interface GameModel {
  id: number;
  slug: string;
  name: string;
  description?: string;
  description_raw?: string;
  released: string | null;
  rating: number;
  metacritic: number | null;
  background_image: string | null;
  genres: RawgGenre[];
  platforms: RawgPlatformRef[];
  publishers?: RawgPublisher[];
  price: number;
}

export interface RawgPublisher {
  id: number;
  name: string;
  slug: string;
}

export interface RawgFilterItem {
  id: number;
  name: string;
  slug: string;
}

export interface RawgScreenshot {
  id: number;
  image: string;
}

export interface RawgMovie {
  id: number;
  name: string;
  preview: string;
  data: {
    "480": string;
    max: string;
  };
}

export interface GameListResult {
  count: number;
  results: GameModel[];
}
