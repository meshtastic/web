/**
 * How a node is named in lists, avatars and headers. Pure: the
 * localised fallback ("Meshtastic 5a97") is supplied by the caller.
 */

export interface NodeNames {
  readonly longName?: string | null;
  readonly shortName?: string | null;
}

const MAX_INITIALS = 4;

const clean = (value: string | null | undefined): string =>
  (value ?? "").trim();

/** Last four hex digits of a node number, upper-case: `!71275a97` → `5A97`. */
export const nodeIdSuffix = (nodeNum: number): string =>
  (nodeNum >>> 0).toString(16).toUpperCase().padStart(4, "0").slice(-4);

/** Canonical `!xxxxxxxx` node id. */
export const formatNodeId = (nodeNum: number): string =>
  `!${(nodeNum >>> 0).toString(16).padStart(8, "0")}`;

/**
 * Up to four characters for an avatar: the short name the node chose
 * (verbatim, it is usually already an abbreviation), else the first letter
 * of up to two words of the long name, else the node id suffix.
 */
export const initialsFor = (names: NodeNames, nodeNum: number): string => {
  const shortName = clean(names.shortName);
  if (shortName) {
    return Array.from(shortName).slice(0, MAX_INITIALS).join("");
  }
  const words = clean(names.longName).split(/\s+/u).filter(Boolean);
  if (words.length > 0) {
    return words
      .slice(0, 2)
      .map((word) => Array.from(word)[0] ?? "")
      .join("")
      .toUpperCase();
  }
  return nodeIdSuffix(nodeNum);
};

/**
 * Name to show for a node: long name, then short name, then the caller's
 * localised fallback built from the id suffix.
 */
export const nodeDisplayName = (
  names: NodeNames,
  nodeNum: number,
  fallback: (idSuffix: string) => string,
): string =>
  clean(names.longName) ||
  clean(names.shortName) ||
  fallback(nodeIdSuffix(nodeNum));
