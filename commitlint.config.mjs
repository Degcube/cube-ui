// Commit messages feed `nx release` (conventional commits), so the commit-msg hook and the CI check them with the same rules.
const TYPES = ["feat", "fix", "refactor", "perf", "test", "docs", "style", "build", "ci", "chore", "revert"];
// Subjects that name no change at all, alone or as a prefix ("more refactor", "minor fixes").
const FILLER_SUBJECT = /^(wip|state|stuff|misc|changes?|updates?|fixes?|fixed|cleanup|tweaks?|(more|minor|various|some|small|further)\b.*)$/i;
const MIN_SUBJECT_WORDS = 3;
const EN_OR_EM_DASH = /[–—]/;
// Only the author belongs into the log: no co-author trailers and no "generated with" lines.
const ATTRIBUTION = /^(co-authored-by:|.*generated (with|by) )/im;

export default {
  extends: ["@commitlint/config-conventional"],
  plugins: [
    {
      rules: {
        "subject-names-the-change": ({ subject }) => {
          const text = (subject ?? "").trim();
          const words = text.split(/\s+/).filter(Boolean);

          if (FILLER_SUBJECT.test(text) || words.length < MIN_SUBJECT_WORDS)
            return [false, `"${text}" does not say what changed: name the thing and what happened to it, in at least ${MIN_SUBJECT_WORDS} words`];

          return [true];
        },
        "no-en-or-em-dash": ({ raw }) => (EN_OR_EM_DASH.test(raw ?? "") ? [false, "no en or em dashes, use a hyphen or a colon"] : [true]),
        "no-attribution": ({ raw }) =>
          ATTRIBUTION.test(raw ?? "") ? [false, "no co-author trailers or generated-with lines, only the author is in the log"] : [true],
      },
    },
  ],
  rules: {
    "type-enum": [2, "always", TYPES],
    "scope-case": [2, "always", "kebab-case"],
    "subject-min-length": [2, "always", 10],
    "header-max-length": [2, "always", 100],
    "body-max-line-length": [2, "always", 160],
    "subject-names-the-change": [2, "always"],
    "no-en-or-em-dash": [2, "always"],
    "no-attribution": [2, "always"],
  },
};
