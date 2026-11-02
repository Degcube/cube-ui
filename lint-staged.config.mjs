// Pre-commit tasks (run by husky through `npx lint-staged`).
//
// ESLint runs once per Nx project over that project's staged files: the projects use their own flat configs (Angular rules live
// in packages/components and apps/demo, not in the root config), and one type-aware ESLint process per project is far cheaper
// than lint-staged's per-chunk invocations, which exhausted memory on large commits.
import path from "node:path";

const PROJECTS = [
  { name: "components", root: "packages/components" },
  { name: "demo", root: "apps/demo" },
];
// cmd.exe refuses command lines above 8191 characters.
const MAX_PATTERNS_LENGTH = 7000;

const toPosix = (file) => path.relative(process.cwd(), file).split(path.sep).join("/");
const quote = (files) => files.map((file) => `"${file}"`).join(" ");
const isInProject = (file) => PROJECTS.some((project) => file.startsWith(`${project.root}/`));

const lintProject = (project, files) => {
  const patterns = files.map((file) => `--lintFilePatterns="${file}"`).join(" ");

  // A commit too large for one command line gets its whole project checked instead, without rewriting anything.
  return patterns.length > MAX_PATTERNS_LENGTH ? `npx nx lint ${project.name}` : `npx nx lint ${project.name} --fix ${patterns}`;
};

const lint = (files) => {
  const relative = files.map(toPosix);
  const rootFiles = relative.filter((file) => !isInProject(file) && !file.endsWith(".html"));
  const commands = [];

  for (const project of PROJECTS) {
    const projectFiles = relative.filter((file) => file.startsWith(`${project.root}/`));

    if (projectFiles.length > 0)
      commands.push(lintProject(project, projectFiles));
  }

  if (rootFiles.length > 0)
    commands.push(`eslint --fix --max-warnings=0 ${quote(rootFiles)}`);

  return commands;
};

export default {
  "*.{ts,js,mjs,cjs,html}": [lint, "prettier --write"],
  "*.scss": ["stylelint --fix", "prettier --write"],
  "*.{json,md,yml,yaml}": ["prettier --write"],
};
