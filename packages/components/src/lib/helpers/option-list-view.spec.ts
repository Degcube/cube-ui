import { signal } from "@angular/core";
import { SelectOption } from "../interfaces/select-option";
import { OptionListEntry } from "./option-list";
import { OptionListPopupKeys, OptionListView } from "./option-list-view";

const entries: OptionListEntry<number>[] = [
  { label: "Off", value: 0, disabled: true },
  { label: "One", value: 1 },
  { label: "Group", items: [{ label: "Two", value: 2 }] },
  { label: "Three", value: 3, disabled: true },
];

const key = (name: string): KeyboardEvent => new KeyboardEvent("keydown", { key: name, cancelable: true });

describe("OptionListView", () => {
  const options = signal<OptionListEntry<number>[]>(entries);
  const selection = signal<number[]>([]);
  const compareWith = signal<(a: number, b: number) => boolean>((a, b) => a === b);
  const open = signal(true);
  let view: OptionListView<number>;
  let keys: OptionListPopupKeys<number> & { show: jest.Mock; activate: jest.Mock };

  const labels = (): string[] => view.visibleOptions().map((option) => option.label);

  beforeEach(() => {
    options.set(entries);
    selection.set([]);
    open.set(true);
    keys = { filter: false, show: jest.fn(), activate: jest.fn() };
    view = new OptionListView({ id: "list", options, selection, compareWith, elements: () => [], visible: open });
  });

  describe("visibleGroups()", () => {
    it("flat and grouped entries: numbers the options across the groups", () => {
      expect(view.visibleGroups().map((group) => [group.label, group.items.map((item) => item.index)])).toEqual([
        [null, [0, 1]],
        ["Group", [2]],
        [null, [3]],
      ]);
    });

    it("query: keeps the matching options", () => {
      view.filterText.set("t");

      expect(labels()).toEqual(["Two", "Three"]);
    });
  });

  describe("hasOptions()", () => {
    it("query without a match: stays true", () => {
      view.filterText.set("zzz");

      expect(view.hasOptions()).toBe(true);
    });

    it("no options: returns false", () => {
      options.set([]);

      expect(view.hasOptions()).toBe(false);
    });
  });

  describe("groupId()", () => {
    it("by default: derives the id from the list id and the index", () => {
      expect(view.groupId(1)).toBe("list-group-1");
    });
  });

  describe("isSelected()", () => {
    it("option holding a selected value: returns true", () => {
      selection.set([1]);

      expect(view.isSelected(view.allOptions()[1])).toBe(true);
    });

    it("option without a selected value: returns false", () => {
      selection.set([1]);

      expect(view.isSelected(view.allOptions()[2])).toBe(false);
    });
  });

  describe("activeOption()", () => {
    it("nothing highlighted: returns undefined", () => {
      expect(view.activeOption()).toBeUndefined();
    });

    it("option highlighted: returns it", () => {
      view.navigator.active.set(2);

      expect(view.activeOption()?.label).toBe("Two");
    });
  });

  describe("navigator", () => {
    it("options replaced by new objects of the same values: keeps the highlight", () => {
      view.navigator.active.set(1);

      options.set([
        { label: "Two", value: 2 },
        { label: "Uno", value: 1 },
      ]);

      expect(view.activeOption()?.label).toBe("Uno");
    });

    it("list hidden: has no active id", () => {
      view.navigator.active.set(1);
      open.set(false);

      expect(view.navigator.activeId()).toBeNull();
    });
  });

  describe("highlightSelected()", () => {
    it("enabled selected option: highlights it", () => {
      selection.set([2]);

      view.highlightSelected();
      expect(view.activeOption()?.label).toBe("Two");
    });

    it("only a disabled option selected: highlights the first enabled option", () => {
      selection.set([3]);

      view.highlightSelected();
      expect(view.activeOption()?.label).toBe("One");
    });
  });

  describe("onFilterInput()", () => {
    it("query: narrows the list and highlights the first enabled match", () => {
      const input = document.createElement("input");
      const event = new Event("input");

      input.value = "t";
      input.dispatchEvent(event);
      view.onFilterInput(event);

      expect(view.filterText()).toBe("t");
      expect(view.activeOption()?.label).toBe("Two");
    });
  });

  describe("onArrowKey()", () => {
    it("ArrowDown: moves to the next enabled option and takes the key", () => {
      const event = key("ArrowDown");

      view.navigator.active.set(1);

      view.onArrowKey(event);
      expect(view.activeOption()?.label).toBe("Two");
      expect(event.defaultPrevented).toBe(true);
    });

    it("ArrowUp: moves to the previous enabled option", () => {
      view.navigator.active.set(2);

      view.onArrowKey(key("ArrowUp"));
      expect(view.activeOption()?.label).toBe("One");
    });
  });

  describe("onEdgeKey()", () => {
    it("Home: highlights the first enabled option and takes the key", () => {
      const event = key("Home");

      view.onEdgeKey(event);
      expect(view.activeOption()?.label).toBe("One");
      expect(event.defaultPrevented).toBe(true);
    });

    it("End: highlights the last enabled option", () => {
      view.onEdgeKey(key("End"));

      expect(view.activeOption()?.label).toBe("Two");
    });
  });

  describe("onPopupKeydown()", () => {
    const highlightOne = (): SelectOption<number> | undefined => {
      view.navigator.active.set(1);

      return view.activeOption();
    };

    it.each(["ArrowDown", "ArrowUp", "Enter", " "])("%s on a closed list: opens it and takes the key", (name) => {
      const event = key(name);

      open.set(false);

      view.onPopupKeydown(event, keys);
      expect(keys.show).toHaveBeenCalledTimes(1);
      expect(event.defaultPrevented).toBe(true);
    });

    it.each(["Home", "End"])("%s on a closed list: leaves the key to the browser", (name) => {
      const event = key(name);

      open.set(false);

      view.onPopupKeydown(event, keys);
      expect(keys.show).not.toHaveBeenCalled();
      expect(event.defaultPrevented).toBe(false);
    });

    it("ArrowDown on an open list: moves the highlight", () => {
      highlightOne();

      view.onPopupKeydown(key("ArrowDown"), keys);
      expect(view.activeOption()?.label).toBe("Two");
      expect(keys.show).not.toHaveBeenCalled();
    });

    it("End on an open list: highlights the last enabled option", () => {
      view.onPopupKeydown(key("End"), keys);

      expect(view.activeOption()?.label).toBe("Two");
    });

    it.each(["Enter", " "])("%s on a highlighted option: activates it", (name) => {
      const option = highlightOne();

      view.onPopupKeydown(key(name), keys);
      expect(keys.activate).toHaveBeenCalledWith(option);
    });

    it("Enter with nothing highlighted: activates nothing and takes the key", () => {
      const event = key("Enter");

      view.onPopupKeydown(event, keys);
      expect(keys.activate).not.toHaveBeenCalled();
      expect(event.defaultPrevented).toBe(true);
    });

    it("Space with a search box on an open list: leaves it to the input", () => {
      const event = key(" ");

      highlightOne();

      view.onPopupKeydown(event, { ...keys, filter: true });
      expect(keys.activate).not.toHaveBeenCalled();
      expect(event.defaultPrevented).toBe(false);
    });

    it("Space with a search box on a closed list: opens it", () => {
      open.set(false);

      view.onPopupKeydown(key(" "), { ...keys, filter: true });
      expect(keys.show).toHaveBeenCalledTimes(1);
    });

    it("Enter with a search box: still activates", () => {
      const option = highlightOne();

      view.onPopupKeydown(key("Enter"), { ...keys, filter: true });
      expect(keys.activate).toHaveBeenCalledWith(option);
    });

    it("any other key: leaves it to the component", () => {
      const event = key("a");

      view.onPopupKeydown(event, keys);
      expect(event.defaultPrevented).toBe(false);
    });
  });
});
