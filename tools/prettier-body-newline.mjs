// Prettier has no option for this: it pulls `if (a) b();` and `for (...) b();` onto one line whenever it fits, so a body without braces is forced onto its own line here.
import { doc } from "prettier";
import { printers as builtInPrinters } from "prettier/plugins/estree";

const estree = builtInPrinters.estree;
const LOOPS = new Set(["ForStatement", "ForInStatement", "ForOfStatement", "WhileStatement"]);

function isBodyWithoutBraces({ key, node, parent }) {
  if (node.type === "BlockStatement")
    return false;

  if (parent?.type === "IfStatement")
    return key === "consequent" || (key === "alternate" && node.type !== "IfStatement");

  return LOOPS.has(parent?.type) && key === "body";
}

function print(path, options, printChild, args) {
  const printed = estree.print(path, options, printChild, args);

  return isBodyWithoutBraces(path) ? [doc.builders.breakParent, printed] : printed;
}

export const printers = { estree: { ...estree, print } };
