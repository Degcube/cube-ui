/** HTMLDialogElement whose show/close methods may be missing (jsdom, very old engines). */
export type DialogElement = HTMLDialogElement & Partial<Pick<HTMLDialogElement, "show" | "showModal" | "close">>;
