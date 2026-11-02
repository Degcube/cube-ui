import { Champion, Role } from "./table.types";

// name, role, release year
export const RAW: [string, Role, number][] = [
  ["Aatrox", "Top", 2013],
  ["Ahri", "Mid", 2011],
  ["Akali", "Mid", 2010],
  ["Alistar", "Support", 2009],
  ["Amumu", "Jungle", 2009],
  ["Anivia", "Mid", 2009],
  ["Annie", "Mid", 2009],
  ["Aphelios", "Bot", 2019],
  ["Ashe", "Bot", 2009],
  ["Aurelion Sol", "Mid", 2016],
  ["Azir", "Mid", 2014],
  ["Bard", "Support", 2015],
  ["Blitzcrank", "Support", 2009],
  ["Braum", "Support", 2014],
  ["Caitlyn", "Bot", 2011],
  ["Camille", "Top", 2016],
  ["Cassiopeia", "Mid", 2010],
  ["Darius", "Top", 2012],
  ["Diana", "Jungle", 2012],
  ["Draven", "Bot", 2012],
  ["Ekko", "Jungle", 2015],
  ["Elise", "Jungle", 2012],
  ["Evelynn", "Jungle", 2009],
  ["Ezreal", "Bot", 2010],
  ["Fiora", "Top", 2012],
  ["Gangplank", "Top", 2009],
  ["Garen", "Top", 2010],
  ["Gnar", "Top", 2014],
  ["Graves", "Jungle", 2011],
  ["Hecarim", "Jungle", 2012],
  ["Irelia", "Top", 2010],
  ["Janna", "Support", 2009],
  ["Jax", "Top", 2009],
  ["Jhin", "Bot", 2016],
  ["Jinx", "Bot", 2013],
  ["Kai'Sa", "Bot", 2018],
  ["Karma", "Support", 2011],
  ["Kassadin", "Mid", 2009],
  ["Kha'Zix", "Jungle", 2012],
  ["LeBlanc", "Mid", 2010],
  ["Lee Sin", "Jungle", 2011],
  ["Leona", "Support", 2011],
  ["Lulu", "Support", 2012],
  ["Lux", "Mid", 2010],
  ["Malphite", "Top", 2009],
  ["Miss Fortune", "Bot", 2010],
  ["Nami", "Support", 2012],
  ["Nautilus", "Support", 2012],
  ["Orianna", "Mid", 2011],
  ["Ornn", "Top", 2017],
  ["Pyke", "Support", 2018],
  ["Renekton", "Top", 2011],
  ["Riven", "Top", 2011],
  ["Sett", "Top", 2020],
  ["Syndra", "Mid", 2012],
  ["Thresh", "Support", 2013],
  ["Vayne", "Bot", 2011],
  ["Viego", "Jungle", 2021],
  ["Yasuo", "Mid", 2013],
  ["Zed", "Mid", 2012],
];

/** Deterministic pseudo random number in [0, 1) so the dataset looks realistic but never changes. */
export function noise(seed: number): number {
  const x = Math.sin(seed * 12.9898) * 43758.5453;

  return x - Math.floor(x);
}

export const CHAMPIONS: Champion[] = RAW.map(([name, role, year], index) => ({
  id: index + 1,
  name,
  role,
  difficulty: 1 + Math.floor(noise(index + 1) * 5),
  winRate: Math.round((46 + noise(index + 100) * 8) * 10) / 10,
  pickRate: Math.round(noise(index + 200) * 25 * 10) / 10,
  releaseDate: new Date(year, Math.floor(noise(index + 300) * 12), 1 + Math.floor(noise(index + 400) * 28)),
  free: noise(index + 500) > 0.7,
  stats: { games: 1000 + Math.floor(noise(index + 600) * 90000), bans: Math.floor(noise(index + 700) * 20000) },
}));

/** Deep copy of the first `count` champions, for examples that write to their rows (cell editing). */
export const copyOf = (count: number): Champion[] => CHAMPIONS.slice(0, count).map((champion) => ({ ...champion, stats: { ...champion.stats } }));
export const percent = (value: unknown): string => (typeof value === "number" ? `${value.toFixed(1)} %` : "");
export const date = (value: unknown): string => (value instanceof Date ? value.toLocaleDateString() : "");
export const isoDate = (value: unknown): string => (value instanceof Date ? value.toISOString().slice(0, 10) : "");

export function highlightRow(row: Champion): string | undefined {
  return row.winRate >= 52 ? "demo-row--strong" : row.winRate < 48 ? "demo-row--weak" : undefined;
}

export function rowOpacity(row: Champion): Record<string, string> | undefined {
  return row.free ? undefined : { opacity: "0.7" };
}

export function onlyFreeSelectable(row: Champion): boolean {
  return row.free;
}
