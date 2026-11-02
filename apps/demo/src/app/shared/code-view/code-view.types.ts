export interface DemoSourceFile {
  name: string;
  code: string;
}

export interface DemoSources {
  html: string;
  ts: string;
  scss: string | null;
  /** The other TypeScript files of the page folder. */
  files: DemoSourceFile[];
}
