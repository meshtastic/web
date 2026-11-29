/**
 * @meshtastic/web-sdk: a framework-agnostic Meshtastic client for the
 * browser, over the Kotlin SDK. Open a client for a transport, wrap it in a
 * `MeshSession`, and read the radio through the session's signals.
 */

// Protobufs and shared packet types
export { Protobuf, Types } from "./protobuf.ts";

// Opening a radio
export {
  type BluetoothTarget,
  type ConnectionStateJs,
  createBluetoothClient,
  createHttpClient,
  createSerialClient,
  loadKmp,
  MAX_RECONNECT_ATTEMPTS,
  type MeshtasticClient,
  type SdkStorage,
  type SerialTarget,
} from "./client.ts";
export {
  type ConnectErrorKind,
  connectErrorKind,
  reconnectAttempt,
  type SessionConnectionStatus,
  toConnectionStatus,
} from "./connectionState.ts";

// Sessions
export {
  type ConnectionProgress,
  type ConnectionProgressCounters,
  MeshSession,
  type SessionOptions,
} from "./session.ts";
export { MeshRegistry } from "./registry.ts";
export type { DeviceClient } from "./device.ts";
export type { Channel, ChannelsClient, MeshBeaconOffer } from "./channels.ts";
export {
  NODE_LOAD_TIMEOUT_MS,
  type NodeError,
  type NodeErrorType,
  type NodesAdmin,
  NodesClient,
} from "./nodes.ts";
export type { TelemetryClient } from "./telemetry.ts";
export { BROADCAST_NUM } from "./packets.ts";

// Chat
export {
  ChatClient,
  type ChatClientOptions,
  type ChatTransport,
  type ChatUnread,
  conversationFor,
  DIRECT_SEND_HOOK_TIMEOUT_MS,
  type SendReactionInput,
  SendTextError,
  type SendTextInput,
  type ToggleReactionOutcome,
} from "./chat.ts";
export {
  type AddFilterWordError,
  MessageFilterClient,
} from "./messageFilter.ts";

// Radio and module settings
export {
  ConfigEditor,
  type ConfigEditorIo,
  ManagedModeNotAloneError,
  type ModuleConfig,
  type ModuleConfigSection,
  type RadioConfig,
  type RadioConfigSection,
  type SaveOutcome,
} from "./configEditor.ts";
export { editorFor } from "./configEditorIo.ts";
export {
  AdminError,
  type AdminVariant,
  editSettings,
  sendAdmin,
} from "./admin.ts";
export {
  type ModuleMessageKind,
  type ModuleMessages,
  moduleMessagesFor,
} from "./moduleMessages.ts";

// Events, signals and logging
export { Emitter } from "./emitter.ts";
export { constantSignal, type ReadonlySignal, toReadonly } from "./signals.ts";
export {
  type Logger,
  type LoggerFactory,
  resetLoggerFactory,
  setLoggerFactory,
} from "./logger.ts";

// Storage: what a session persists through, and the shapes it stores
export {
  base64Decode,
  base64Encode,
  type ConversationKey,
  conversationKeyString,
  type DraftRepository,
  EMPTY_STORED_FILTER,
  inferConversation,
  type Message,
  type MessageCursor,
  type MessageDeliveryPatch,
  type MessageFilterRepository,
  MessageFilterStorageError,
  type MessageRef,
  type MessageRepository,
  MessageState,
  type Node,
  type NodesRepository,
  parseConversationKey,
  type Reaction,
  type ReactionDeliveryPatch,
  type RetentionPolicy,
  type StoredConversation,
  type StoredMessageFilter,
  type TelemetryKind,
  type TelemetryReading,
  type TelemetryRepository,
  type TelemetryRetentionPolicy,
} from "./storage/types.ts";

// Conversation lists
export {
  type ConversationFilter,
  filterConversations,
  matchesSearch,
  normalizeForSearch,
} from "./messaging/conversationList.ts";
export {
  buildSidebarConversations,
  createRowStabilizer,
  EMPTY_SUMMARIES,
  mentionAttention,
  type SidebarConversation,
  sidebarAccessors,
  type SummaryMap,
} from "./messaging/conversations.ts";

// Threads, delivery, reactions and relays
export { excerpt, type ThreadMessage } from "./messaging/thread.ts";
export type { DeliveryState } from "./messaging/deliveryState.ts";
export { type ReactionChip, reactionKey } from "./messaging/reactions.ts";
export { relayNodeLabel, shownRelayNode } from "./messaging/relayNode.ts";

// Mentions and the composer
export {
  applyComposerEdit,
  composerMentionQuery,
  composerText,
  deleteMention,
  insertMention,
  type MentionCandidate,
  type MentionName,
  matchMentionCandidates,
  mentionLabel,
  mentionsToText,
  NO_MENTION_NAMES,
  parseMentions,
  textMentionsNode,
  wireToDisplayOffset,
} from "./messaging/mentions.ts";

// Message filter entries
export {
  parseFilterEntry,
  sortFilterEntries,
  validateFilterEntry,
} from "./messaging/messageFilter.ts";

// Node identity and firmware
export {
  formatNodeId,
  initialsFor,
  nodeDisplayName,
  type NodeNames,
  nodeIdSuffix,
} from "./utils/nodeIdentity.ts";
export {
  firmwareAtLeast,
  type FirmwareSupport,
  MIN_FIRMWARE_VERSION,
} from "./utils/firmware.ts";
