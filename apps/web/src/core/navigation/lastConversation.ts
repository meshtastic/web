/** The conversation last open on a radio, to return to from other pages. */
export interface LastConversation {
  readonly type: "direct" | "broadcast";
  readonly chatId: number;
}

/** Each radio's last conversation, keyed by the radio's node number. */
export type LastConversations = Readonly<Record<number, LastConversation>>;

const isLastConversation = (value: unknown): value is LastConversation => {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const { type, chatId } = value as Record<string, unknown>;
  return (
    (type === "direct" || type === "broadcast") &&
    typeof chatId === "number" &&
    Number.isInteger(chatId) &&
    chatId >= 0
  );
};

/** Stored last conversations; malformed entries are dropped. */
export const parseLastConversations = (value: unknown): LastConversations => {
  if (typeof value !== "object" || value === null) {
    return {};
  }
  return Object.fromEntries(
    Object.entries(value).filter(
      ([nodeNum, conversation]) =>
        /^\d+$/.test(nodeNum) && isLastConversation(conversation),
    ),
  );
};

/**
 * Where Messages should open for this radio: its last conversation while
 * the setting is on, else undefined (the chat list). Shared by the rail
 * and the `g c` shortcut.
 */
export const reopenedConversation = (
  state: {
    readonly reopenLastConversation: boolean;
    readonly lastConversations: LastConversations;
  },
  myNodeNum: number | undefined,
): LastConversation | undefined =>
  state.reopenLastConversation && myNodeNum !== undefined
    ? state.lastConversations[myNodeNum]
    : undefined;
