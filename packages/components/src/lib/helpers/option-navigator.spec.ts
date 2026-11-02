import { ElementRef, signal } from "@angular/core";
import { OptionNavigator } from "./option-navigator";

interface Item {
  disabled?: boolean;
}

interface Named extends Item {
  name: string;
}

const elementRef = (scroll: jest.Mock): ElementRef<HTMLElement> => {
  const element = document.createElement("div");

  element.scrollIntoView = scroll;

  return new ElementRef(element);
};

describe("OptionNavigator", () => {
  const items = signal<Item[]>([{ disabled: true }, {}, { disabled: true }, {}]);
  const scrolls = [jest.fn(), jest.fn(), jest.fn(), jest.fn()];
  let navigator: OptionNavigator<Item>;

  beforeEach(() => {
    scrolls.forEach((scroll) => scroll.mockClear());
    navigator = new OptionNavigator({ id: "list", options: items, elements: () => scrolls.map(elementRef) });
  });

  describe("optionId()", () => {
    it("by default: derives the id from the list id and the index", () => {
      expect(navigator.optionId(2)).toBe("list-option-2");
    });
  });

  describe("activeId()", () => {
    it("nothing highlighted: returns null", () => {
      expect(navigator.activeId()).toBeNull();
    });

    it("entry highlighted: returns its option id", () => {
      navigator.active.set(3);
      expect(navigator.activeId()).toBe("list-option-3");
    });

    it("list hidden: returns null until it becomes visible", () => {
      const visible = signal(false);
      const popup = new OptionNavigator<Item>({ id: "list", options: items, elements: () => [], visible });

      popup.active.set(1);
      expect(popup.activeId()).toBeNull();

      visible.set(true);
      expect(popup.activeId()).toBe("list-option-1");
    });
  });

  describe("active", () => {
    it("options replaced with the entry still in them: follows it to its new index", () => {
      const first: Item = {};
      const second: Item = {};
      const list = signal<Item[]>([first, second]);
      const replaced = new OptionNavigator<Item>({ id: "list", options: list, elements: () => [] });

      replaced.active.set(1);
      list.set([second, first]);

      expect(replaced.active()).toBe(0);
    });

    it("options replaced without the entry: clears the highlight", () => {
      const list = signal<Item[]>([{}, {}]);
      const replaced = new OptionNavigator<Item>({ id: "list", options: list, elements: () => [] });

      replaced.active.set(1);
      list.set([{}]);

      expect(replaced.active()).toBe(-1);
      expect(replaced.activeId()).toBeNull();
    });

    describe("[same]", () => {
      const same = (a: Named, b: Named): boolean => a.name === b.name;
      const follow = (before: Named[], after: Named[], active: number): number => {
        const list = signal<Named[]>(before);
        const replaced = new OptionNavigator<Named>({ id: "list", options: list, elements: () => [], same });

        replaced.active.set(active);
        list.set(after);

        return replaced.active();
      };

      it("options replaced by new objects of the same entries: follows the entry to its new index", () => {
        expect(follow([{ name: "a" }, { name: "b" }], [{ name: "b" }, { name: "a" }], 1)).toBe(0);
      });

      it("options replaced without an equal entry: clears the highlight", () => {
        expect(follow([{ name: "a" }], [{ name: "b" }], 0)).toBe(-1);
      });

      it("equal entry turned disabled: clears the highlight", () => {
        expect(follow([{ name: "a" }], [{ name: "a", disabled: true }], 0)).toBe(-1);
      });

      it("identical entry next to an equal one: stays on the identical one", () => {
        const entry: Named = { name: "a" };

        expect(follow([entry], [{ name: "a" }, entry], 0)).toBe(1);
      });
    });
  });

  describe("hover()", () => {
    it("enabled entry: highlights it without scrolling", () => {
      navigator.hover(1);

      expect(navigator.active()).toBe(1);
      expect(scrolls[1]).not.toHaveBeenCalled();
    });

    it("disabled entry: keeps the highlight", () => {
      navigator.active.set(3);

      navigator.hover(2);
      expect(navigator.active()).toBe(3);
    });

    it("entry greyed out by the component: keeps the highlight", () => {
      navigator.active.set(3);

      navigator.hover(1, true);
      expect(navigator.active()).toBe(3);
    });
  });

  describe("firstEnabled()", () => {
    it("leading disabled entry: returns the first enabled index", () => {
      expect(navigator.firstEnabled()).toBe(1);
    });

    it("nothing enabled: returns -1", () => {
      const disabled = new OptionNavigator<Item>({ id: "list", options: () => [{ disabled: true }], elements: () => [] });

      expect(disabled.firstEnabled()).toBe(-1);
    });
  });

  describe("lastEnabled()", () => {
    it("by default: returns the last enabled index", () => {
      expect(navigator.lastEnabled()).toBe(3);
    });
  });

  describe("move()", () => {
    it("disabled entry in the way: skips it and scrolls the new entry into view", () => {
      navigator.active.set(1);

      navigator.move(1);
      expect(navigator.active()).toBe(3);
      expect(scrolls[3]).toHaveBeenCalledWith({ block: "nearest" });
    });

    it("past the last enabled entry: stops there", () => {
      navigator.active.set(3);

      navigator.move(1);
      expect(navigator.active()).toBe(3);
    });

    it("past the first enabled entry: stops there", () => {
      navigator.active.set(3);

      navigator.move(-1);
      navigator.move(-1);
      expect(navigator.active()).toBe(1);
    });

    it("nothing enabled: leaves nothing highlighted", () => {
      const disabled = new OptionNavigator<Item>({ id: "list", options: () => [{ disabled: true }], elements: () => [] });

      disabled.move(1);
      expect(disabled.active()).toBe(-1);
    });
  });
});
