/** HTMLElement with the Popover API, which older engines (and jsdom) do not implement. */
export type PopoverElement = HTMLElement & Partial<Pick<HTMLElement, "showPopover" | "hidePopover">>;
