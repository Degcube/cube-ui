import { SelectOption } from "../interfaces/select-option";
import {
  OptionListEntry,
  flattenOptionViews,
  flattenOptions,
  groupOptionViews,
  isOptionGroup,
  nextEnabledIndex,
  selectAllState,
  selectedOptionSet,
  selectionValues,
  toggleAllValues,
} from "./option-list";

const option = (label: string, disabled = false): SelectOption<string> => ({ label, value: label, disabled });
const compare = (a: string, b: string): boolean => a === b;
const isDisabled = (entry: SelectOption<string>): boolean => entry.disabled === true;

describe("isOptionGroup()", () => {
  it("entry with items: returns true", () => {
    expect(isOptionGroup({ label: "Group", items: [] })).toBe(true);
  });

  it("plain option: returns false", () => {
    expect(isOptionGroup(option("a"))).toBe(false);
  });
});

describe("flattenOptions()", () => {
  it("groups between options: returns all options in list order", () => {
    const entries: OptionListEntry<string>[] = [option("a"), { label: "Group", items: [option("b"), option("c")] }, option("d")];

    expect(flattenOptions(entries).map((entry) => entry.label)).toEqual(["a", "b", "c", "d"]);
  });
});

describe("selectionValues()", () => {
  it("null: returns an empty array", () => {
    expect(selectionValues<string>(null)).toEqual([]);
  });

  it("single value: wraps it", () => {
    expect(selectionValues("a")).toEqual(["a"]);
  });

  it("array: returns the same array", () => {
    const values = ["a", "b"];

    expect(selectionValues(values)).toBe(values);
  });
});

describe("selectedOptionSet()", () => {
  const options = [option("a"), option("b"), option("c")];

  it("values with and without an option: holds the options of the matching values", () => {
    expect([...selectedOptionSet(options, ["c", "a", "gone"], compare)]).toEqual([options[0], options[2]]);
  });

  it("two options with an equal value: holds both", () => {
    const twins = [option("a"), option("a")];

    expect(selectedOptionSet(twins, ["a"], compare).size).toBe(2);
  });

  it("asymmetric compare: passes the option value first", () => {
    const set = selectedOptionSet(options, ["A"], (optionValue, value) => optionValue === value.toLowerCase());

    expect(set.has(options[0])).toBe(true);
  });

  it("no values: is empty", () => {
    expect(selectedOptionSet(options, [], compare).size).toBe(0);
  });
});

describe("nextEnabledIndex()", () => {
  const items = [option("a", true), option("b"), option("c", true), option("d"), option("e", true)];

  it("disabled entry ahead: skips it", () => {
    expect(nextEnabledIndex(items, 1, 1, isDisabled)).toBe(3);
  });

  it("disabled entry behind: skips it", () => {
    expect(nextEnabledIndex(items, 3, -1, isDisabled)).toBe(1);
  });

  it("nothing enabled further on: stays on the given index", () => {
    expect(nextEnabledIndex(items, 3, 1, isDisabled)).toBe(3);
  });

  it("-1 going forward: finds the first enabled item", () => {
    expect(nextEnabledIndex(items, -1, 1, isDisabled)).toBe(1);
  });

  it("list length going backward: finds the last enabled item", () => {
    expect(nextEnabledIndex(items, items.length, -1, isDisabled)).toBe(3);
  });

  it("nothing enabled from outside the list: returns -1", () => {
    expect(nextEnabledIndex([option("a", true)], -1, 1, isDisabled)).toBe(-1);
  });
});

describe("groupOptionViews()", () => {
  const entries: OptionListEntry<string>[] = [
    option("Apple"),
    option("Banana"),
    { label: "Citrus", items: [option("Lemon"), option("Lime")] },
    option("Melon"),
  ];
  const labels = (query: string): (string | null)[][] =>
    groupOptionViews(entries, query).map((group) => [group.label, ...group.items.map((item) => item.option.label)]);

  it("empty query: lays out neighbouring options in one group with a null label", () => {
    expect(labels("")).toEqual([
      [null, "Apple", "Banana"],
      ["Citrus", "Lemon", "Lime"],
      [null, "Melon"],
    ]);
  });

  it("groups between options: numbers the items without gaps", () => {
    const indices = groupOptionViews(entries, "").flatMap((group) => group.items.map((item) => item.index));

    expect(indices).toEqual([0, 1, 2, 3, 4]);
  });

  it("query with capitals and spaces: keeps the matching options", () => {
    expect(labels("  LE ")).toEqual([
      [null, "Apple"],
      ["Citrus", "Lemon"],
    ]);
  });

  it("query with gaps in the list: numbers only the remaining items", () => {
    const indices = groupOptionViews(entries, "le").flatMap((group) => group.items.map((item) => item.index));

    expect(indices).toEqual([0, 1]);
  });

  it("query matching nothing in a group: leaves the group out", () => {
    expect(labels("banana")).toEqual([[null, "Banana"]]);
  });
});

describe("flattenOptionViews()", () => {
  it("several groups: returns their options in order", () => {
    const groups = groupOptionViews([option("a"), { label: "Group", items: [option("b")] }], "");

    expect(flattenOptionViews(groups).map((entry) => entry.label)).toEqual(["a", "b"]);
  });
});

describe("selectAllState()", () => {
  const options = [option("a"), option("b"), option("c", true)];
  const selected =
    (...labels: string[]) =>
    (entry: SelectOption<string>): boolean =>
      labels.includes(entry.label);

  it("nothing selected: returns false", () => {
    expect(selectAllState(options, selected())).toBe("false");
  });

  it("some enabled options selected: returns mixed", () => {
    expect(selectAllState(options, selected("a"))).toBe("mixed");
  });

  it("every enabled option selected: returns true", () => {
    expect(selectAllState(options, selected("a", "b"))).toBe("true");
  });

  it("only a disabled option selected: returns false", () => {
    expect(selectAllState(options, selected("c"))).toBe("false");
  });

  it("no enabled option at all: returns false", () => {
    expect(selectAllState([option("a", true)], selected("a"))).toBe("false");
  });
});

describe("toggleAllValues()", () => {
  const options = [option("a"), option("b"), option("c", true)];

  it("checked: appends the enabled options to the values outside the list", () => {
    expect(toggleAllValues(["other", "b"], options, true, compare)).toEqual(["other", "a", "b"]);
  });

  it("unchecked: removes the enabled options and keeps a selected disabled one", () => {
    expect(toggleAllValues(["a", "c", "other"], options, false, compare)).toEqual(["c", "other"]);
  });

  it("checked with a limit: leaves out the options beyond it", () => {
    expect(toggleAllValues(["other"], options, true, compare, 2)).toEqual(["other", "a"]);
  });

  it("checked with a limit and a later option selected: keeps that option in list order", () => {
    expect(toggleAllValues(["d"], [option("a"), option("b"), option("d")], true, compare, 2)).toEqual(["a", "d"]);
  });

  it("checked with the limit already exceeded: adds nothing", () => {
    expect(toggleAllValues(["x", "y"], options, true, compare, 1)).toEqual(["x", "y"]);
  });

  it("custom compare: finds the values with it", () => {
    const ignoringCase = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();

    expect(toggleAllValues(["A"], options, false, ignoringCase)).toEqual([]);
  });
});
