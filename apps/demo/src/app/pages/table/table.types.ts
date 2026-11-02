export type Role = "Top" | "Jungle" | "Mid" | "Bot" | "Support";

export interface Champion {
  id: number;
  name: string;
  role: Role;
  difficulty: number;
  winRate: number;
  pickRate: number;
  releaseDate: Date;
  free: boolean;
  stats: { games: number; bans: number };
}
