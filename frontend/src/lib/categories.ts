import type { Category } from "./types";

/** Top-level departments (categories without a parent), in display order. */
export function departments(categories: Category[]) {
  return categories.filter((c) => !c.parent);
}

export function childrenOf(categories: Category[], parent: Category) {
  return categories.filter((c) => c.parent === parent.id);
}

export function parentOf(categories: Category[], category: Category) {
  return categories.find((c) => c.id === category.parent);
}
