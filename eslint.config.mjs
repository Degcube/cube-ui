import nx from "@nx/eslint-plugin";
import eslintConfigPrettier from "eslint-config-prettier";

const TEST_NAME_MESSAGE = "Test names read `<scenario>: <expected behaviour>`, without should, works or correctly.";
const TEST_GROUP_MESSAGE = "A test belongs into a describe of its public entry point.";
const TEST_CALL = "CallExpression[callee.name=/^(it|test)$/]";
// `inject(X)`, `inject(X).scoped("a")` and `inject(X).nativeElement`.
const INJECT_FIELD = ":matches([value.callee.name='inject'], [value.callee.object.callee.name='inject'], [value.object.callee.name='inject'])";
const INJECT_ORDER_MESSAGE = "inject() fields come first in a class, ordered public, protected, private.";
// A describe named after a function, such as `describe("clamp()")`, already is the entry point.
const TOP_LEVEL_DESCRIBE =
  ":matches(CallExpression[callee.name='describe'], CallExpression[callee.object.name='test'][callee.property.name='describe']):not([arguments.0.value=/\\(\\)$/])";
const DISABLED_TEST_MESSAGE = "`only` and `skip` silently turn off tests. Remove the modifier before committing.";
const DISABLED_TEST_ALIAS = "/^(fit|xit|xtest|fdescribe|xdescribe)$/";
// The member forms also cover `it.only.each` and Playwright's `test.describe.only`.
const DISABLED_TEST_SELECTORS = [
  "MemberExpression[property.name=/^(only|skip)$/]:matches([object.name=/^(it|test|describe)$/], [object.object.name='test'])",
  `:matches(CallExpression[callee.name=${DISABLED_TEST_ALIAS}], MemberExpression[object.name=${DISABLED_TEST_ALIAS}])`,
];

export default [
  ...nx.configs["flat/base"],
  ...nx.configs["flat/typescript"],
  ...nx.configs["flat/javascript"],
  eslintConfigPrettier,
  {
    ignores: ["**/dist", "**/out-tsc", "**/coverage", "**/.nx", "**/.angular"],
  },
  {
    files: ["**/*.ts", "**/*.tsx", "**/*.js", "**/*.jsx"],
    rules: {
      "@nx/enforce-module-boundaries": [
        "error",
        {
          enforceBuildableLibDependency: true,
          allow: ["^.*/eslint(\\.base)?\\.config\\.[cm]?[jt]s$"],
          depConstraints: [
            {
              sourceTag: "*",
              onlyDependOnLibsWithTags: ["*"],
            },
          ],
        },
      ],
    },
  },
  {
    files: ["**/*.ts"],
    languageOptions: {
      parserOptions: {
        projectService: {
          allowDefaultProject: ["jest.config.ts"],
        },
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      "@typescript-eslint/naming-convention": [
        "error",
        {
          selector: ["classProperty", "parameterProperty"],
          modifiers: ["private"],
          format: ["camelCase"],
          leadingUnderscore: "require",
        },
      ],
      // Aliased inputs are allowed (e.g. a radio button whose "value" input must not clash with the form value signal).
      "@angular-eslint/no-input-rename": "off",
      eqeqeq: ["error", "always"],
      "no-restricted-syntax": [
        "error",
        { selector: `PropertyDefinition:not(${INJECT_FIELD}) ~ PropertyDefinition${INJECT_FIELD}`, message: INJECT_ORDER_MESSAGE },
        {
          selector: `PropertyDefinition[accessibility='private']${INJECT_FIELD} ~ PropertyDefinition[accessibility!='private']${INJECT_FIELD}`,
          message: INJECT_ORDER_MESSAGE,
        },
        {
          selector: `PropertyDefinition[accessibility='protected']${INJECT_FIELD} ~ PropertyDefinition[accessibility='public']${INJECT_FIELD}`,
          message: INJECT_ORDER_MESSAGE,
        },
        {
          selector:
            "MethodDefinition[override=true][key.name=/^(writeValue|setDisabledState|registerOnChange|registerOnTouched)$/]:not(:has(CallExpression[callee.object.type='Super']))",
          message: "This override must call super, otherwise the component and its form control go out of sync without an error.",
        },
      ],
      "padding-line-between-statements": [
        "error",
        { blankLine: "always", prev: "*", next: ["if", "for", "while"] },
        { blankLine: "always", prev: ["if", "for", "while"], next: "*" },
        { blankLine: "always", prev: "*", next: "return" },
        { blankLine: "always", prev: ["const", "let"], next: "*" },
        { blankLine: "any", prev: ["const", "let"], next: ["const", "let"] },
        { blankLine: "always", prev: "multiline-expression", next: "*" },
      ],
      "no-empty-function": "off",
      "@typescript-eslint/no-empty-function": "warn",
      "no-shadow": "off",
      "@typescript-eslint/no-shadow": "error",
      "@typescript-eslint/explicit-member-accessibility": [
        "warn",
        {
          accessibility: "explicit",
          overrides: {
            accessors: "explicit",
            constructors: "no-public",
            methods: "explicit",
            properties: "explicit",
            parameterProperties: "explicit",
          },
        },
      ],
      "@typescript-eslint/no-require-imports": "error",
      "@typescript-eslint/no-inferrable-types": [
        "error",
        {
          ignoreParameters: true,
          ignoreProperties: true,
        },
      ],
      "@typescript-eslint/no-non-null-assertion": "off",
      "@typescript-eslint/member-ordering": [
        "error",
        {
          default: ["signature", "constructor", "public-method", "protected-method", "private-method"],
        },
      ],
      "@typescript-eslint/no-unsafe-call": "error",
      "@typescript-eslint/no-unsafe-member-access": "error",
      "@typescript-eslint/no-unsafe-assignment": "error",
      "@typescript-eslint/no-unsafe-return": "error",
      "@typescript-eslint/no-floating-promises": "error",
      "@typescript-eslint/no-misused-promises": "error",
      "@typescript-eslint/no-unused-expressions": [
        "error",
        {
          allowShortCircuit: true,
        },
      ],
      "@typescript-eslint/explicit-function-return-type": "error",
      "@typescript-eslint/unbound-method": [
        "warn",
        {
          ignoreStatic: true,
        },
      ],
    },
  },
  {
    files: ["**/*.spec.ts", "**/test-setup.ts"],
    rules: {
      // TestBed APIs (fixture.nativeElement, debugElement.query...) are typed as any; type-safety rules only add noise here.
      "@typescript-eslint/explicit-function-return-type": "off",
      "@typescript-eslint/unbound-method": "off",
      "@typescript-eslint/no-unsafe-assignment": "off",
      "@typescript-eslint/no-unsafe-call": "off",
      "@typescript-eslint/no-unsafe-member-access": "off",
      "@typescript-eslint/no-unsafe-return": "off",
      "no-restricted-syntax": [
        "error",
        ...["CallExpression[callee.name=/^(it|test)$/]", "CallExpression[callee.callee.object.name='it']"].flatMap((call) => [
          { selector: `${call} > Literal:first-child:not([value=/^.+: .+$/])`, message: TEST_NAME_MESSAGE },
          { selector: `${call} > TemplateLiteral:first-child:not(:has(TemplateElement[value.raw=/: /]))`, message: TEST_NAME_MESSAGE },
          { selector: `${call} > Literal:first-child[value=/\\b(should|works|correctly)\\b/i]`, message: TEST_NAME_MESSAGE },
        ]),
        { selector: `Program > ExpressionStatement > ${TEST_CALL}`, message: TEST_GROUP_MESSAGE },
        {
          selector: `Program > ExpressionStatement > ${TOP_LEVEL_DESCRIBE} > ArrowFunctionExpression > BlockStatement > ExpressionStatement > ${TEST_CALL}`,
          message: TEST_GROUP_MESSAGE,
        },
        ...DISABLED_TEST_SELECTORS.map((selector) => ({ selector, message: DISABLED_TEST_MESSAGE })),
      ],
    },
  },
];
