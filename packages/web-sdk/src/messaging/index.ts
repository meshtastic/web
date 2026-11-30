/**
 * Helpers for building a chat UI on a `ChatClient`: the conversation list
 * (sidebar rows, search and filters), message display (excerpts, reaction
 * chips, relay labels) and the composer's @mention editing.
 */

// Conversation lists
export {
  type ConversationAccessors,
  type ConversationFilter,
  type ConversationQuery,
  conversationFilters,
  filterConversations,
  matchesSearch,
  normalizeForSearch,
} from "./conversationList.ts";
export {
  type BuildSidebarInput,
  buildSidebarConversations,
  createRowStabilizer,
  EMPTY_SUMMARIES,
  mentionAttention,
  type SidebarChannel,
  type SidebarConversation,
  sidebarAccessors,
} from "./conversations.ts";

// Message display
export { excerpt } from "./thread.ts";
export { reactionKey } from "./reactions.ts";
export {
  type RelayCandidate,
  type RelayHeader,
  relayNodeLabel,
  shownRelayNode,
} from "./relayNode.ts";

// Mentions and the composer
export {
  applyComposerEdit,
  type ComposerEditResult,
  type ComposerText,
  composerMentionQuery,
  composerText,
  deleteMention,
  insertMention,
  type MentionCandidate,
  type MentionQuery,
  type MentionRange,
  matchMentionCandidates,
  mentionLabel,
  wireToDisplayOffset,
} from "./mentions.ts";
