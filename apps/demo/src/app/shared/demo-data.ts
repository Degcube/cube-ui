// The arrays are never mutated; pages that need a variant derive their own copy.
import { SelectOption, TreeNode } from "@cube-ui/components";

export interface Region {
  id: string;
  name: string;
}

export interface Country {
  code: string;
  name: string;
}

export interface FileInfo {
  path: string;
  size?: string;
}

export const ROLES: SelectOption<string>[] = [
  { label: "Top", value: "top" },
  { label: "Jungle", value: "jungle" },
  { label: "Mid", value: "mid" },
  { label: "Bot", value: "bot" },
  { label: "Support", value: "support" },
];

export const ACTIONS: SelectOption<string>[] = [
  { label: "Edit", value: "edit", icon: "pencil" },
  { label: "Duplicate", value: "copy", icon: "copy" },
  { label: "Open", value: "open", icon: "external-link" },
  { label: "Delete", value: "delete", icon: "trash" },
];

/** Plain region objects, for components whose options are rendered in the template (radio buttons). */
export const REGIONS: Region[] = [
  { id: "euw", name: "Europe West" },
  { id: "na", name: "North America" },
  { id: "kr", name: "Korea" },
];

export const REGION_OPTIONS: SelectOption<Region>[] = [
  { label: "Europe West", value: { id: "euw", name: "Europe West" } },
  { label: "Europe Nordic & East", value: { id: "eune", name: "Europe Nordic & East" } },
  { label: "North America", value: { id: "na", name: "North America" } },
  { label: "Korea", value: { id: "kr", name: "Korea" } },
  { label: "Japan (coming soon)", value: { id: "jp", name: "Japan" }, disabled: true },
  { label: "Brazil", value: { id: "br", name: "Brazil" } },
  { label: "Oceania", value: { id: "oce", name: "Oceania" } },
];

/** `REGIONS` as options with their short codes as labels (fits into a select button). */
export const REGION_CODE_OPTIONS: SelectOption<Region>[] = REGIONS.map((region) => ({ label: region.id.toUpperCase(), value: region }));

export const compareRegion = (a: Region, b: Region): boolean => a.id === b.id;

export const COUNTRIES: Country[] = [
  ["AR", "Argentina"],
  ["AU", "Australia"],
  ["AT", "Austria"],
  ["BE", "Belgium"],
  ["BR", "Brazil"],
  ["CA", "Canada"],
  ["CL", "Chile"],
  ["CN", "China"],
  ["DK", "Denmark"],
  ["FI", "Finland"],
  ["FR", "France"],
  ["DE", "Germany"],
  ["GR", "Greece"],
  ["IN", "India"],
  ["IE", "Ireland"],
  ["IT", "Italy"],
  ["JP", "Japan"],
  ["MX", "Mexico"],
  ["NL", "Netherlands"],
  ["NZ", "New Zealand"],
  ["NO", "Norway"],
  ["PL", "Poland"],
  ["PT", "Portugal"],
  ["ES", "Spain"],
  ["SE", "Sweden"],
  ["CH", "Switzerland"],
  ["TR", "Turkey"],
  ["GB", "United Kingdom"],
  ["US", "United States"],
].map(([code, name]) => ({ code, name }));

/** Country names as string options (value = slug), a long flat list for filter examples. */
export const COUNTRY_OPTIONS: SelectOption<string>[] = COUNTRIES.map(({ name }) => ({ label: name, value: name.toLowerCase().replace(/\s+/g, "-") }));

/** A small project folder for the tree examples; "Projects" starts expanded. */
export const FILE_TREE: TreeNode<FileInfo>[] = [
  {
    key: "projects",
    label: "Projects",
    data: { path: "/projects" },
    icon: "folder",
    expanded: true,
    children: [
      {
        key: "website",
        label: "Website",
        data: { path: "/projects/website" },
        icon: "folder",
        children: [
          { key: "index", label: "index.html", data: { path: "/projects/website/index.html", size: "12 KB" }, icon: "file" },
          { key: "styles", label: "styles.css", data: { path: "/projects/website/styles.css", size: "8 KB" }, icon: "file" },
        ],
      },
      {
        key: "overlay",
        label: "Overlay",
        data: { path: "/projects/overlay" },
        icon: "folder",
        children: [{ key: "scoreboard", label: "scoreboard.json", data: { path: "/projects/overlay/scoreboard.json", size: "4 KB" }, icon: "file" }],
      },
    ],
  },
  {
    key: "schedule",
    label: "Schedule",
    data: { path: "/schedule" },
    icon: "folder",
    children: [
      { key: "scrim-block", label: "Scrim block", data: { path: "/schedule/scrim-block" }, icon: "calendar" },
      { key: "patch-review", label: "Patch review", data: { path: "/schedule/patch-review" }, icon: "calendar" },
      { key: "finals-day", label: "Finals day", data: { path: "/schedule/finals-day" }, icon: "calendar", selectable: false },
    ],
  },
  {
    key: "replays",
    label: "Replays",
    data: { path: "/replays" },
    icon: "folder",
    children: [
      {
        key: "spring",
        label: "Spring split",
        data: { path: "/replays/spring" },
        icon: "folder",
        children: [
          { key: "spring-week-1", label: "week-1.rofl", data: { path: "/replays/spring/week-1.rofl", size: "18 MB" }, icon: "file" },
          { key: "spring-week-2", label: "week-2.rofl", data: { path: "/replays/spring/week-2.rofl", size: "21 MB" }, icon: "file" },
        ],
      },
      {
        key: "summer",
        label: "Summer split",
        data: { path: "/replays/summer" },
        icon: "folder",
        children: [
          { key: "semifinal", label: "semifinal.rofl", data: { path: "/replays/summer/semifinal.rofl", size: "24 MB" }, icon: "file" },
          { key: "final", label: "final.rofl", data: { path: "/replays/summer/final.rofl", size: "26 MB" }, icon: "file" },
        ],
      },
    ],
  },
];

/** Root nodes for the lazy-loading examples: the folders fetch their children on first expansion. */
export const LAZY_FILE_TREE: TreeNode<FileInfo>[] = [
  { key: "photos", label: "Photos", data: { path: "/photos" }, icon: "folder", leaf: false },
  { key: "music", label: "Music", data: { path: "/music" }, icon: "folder", leaf: false },
  { key: "readme", label: "README.md", data: { path: "/readme.md", size: "2 KB" }, icon: "file" },
];
