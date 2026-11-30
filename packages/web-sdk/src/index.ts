/**
 * @meshtastic/web-sdk: a framework-agnostic Meshtastic client for the
 * browser, over the Kotlin SDK. `connect` opens a radio and waits for its
 * handshake; read the radio through the session's signals.
 */

// Protobufs and shared packet types
export { Protobuf, Types } from "./protobuf.ts";

// Opening a radio
export {
  type BluetoothConnectOptions,
  connect,
  ConnectError,
  type ConnectFailureKind,
  type ConnectOptions,
  DEFAULT_CONNECT_TIMEOUT_MS,
  type HandshakeOptions,
  type HttpConnectOptions,
  type MeshConnection,
  type SerialConnectOptions,
} from "./connect.ts";
export {
  DevicePickerError,
  type DevicePickerErrorKind,
  MESHTASTIC_BLE_SERVICE,
  requestBluetoothDevice,
  requestSerialPort,
} from "./devicePickers.ts";
export {
  type BluetoothTarget,
  type ConnectionStateJs,
  type CreateClientOptions,
  createBluetoothClient,
  createHttpClient,
  createSerialClient,
  loadKmp,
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
export {
  DEFAULT_UNLOCK_BOOTS,
  type DeviceAdmin,
  type DeviceClient,
  type UnlockOptions,
} from "./device.ts";
export type { Channel, ChannelsClient, MeshBeaconOffer } from "./channels.ts";
export {
  NODE_LOAD_TIMEOUT_MS,
  type NodeError,
  type NodeErrorType,
  type NodesAdmin,
  NodesClient,
} from "./nodes.ts";
export type { TelemetryClient, TelemetryClientOptions } from "./telemetry.ts";
export { BROADCAST_NUM, type OutboundPacket } from "./packets.ts";

// Chat
export {
  ChatClient,
  type ChatClientOptions,
  type ChatDrafts,
  type ChatTransport,
  type ChatUnread,
  DIRECT_SEND_HOOK_TIMEOUT_MS,
  type SendReactionInput,
  SendTextError,
  type SendTextInput,
  type ToggleReactionOutcome,
} from "./chat.ts";
export {
  type AddFilterWordError,
  type ChatFilter,
  MessageFilterClient,
} from "./messageFilter.ts";

// Radio and module settings
export {
  type CommitEachOptions,
  type CommitOptions,
  ConfigEditor,
  type ConfigEditorIo,
  type ConfigEditorOptions,
  ManagedModeNotAloneError,
  type ModuleConfig,
  type ModuleConfigSection,
  type RadioConfig,
  type RadioConfigSection,
  type SaveOutcome,
  type SavePart,
  type SectionInit,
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

// What a chat client's summaries and threads hold. Helpers for turning them
// into a chat UI are in `@meshtastic/web-sdk/messaging`.
export type {
  ConversationSummary,
  SummaryMap,
} from "./messaging/conversations.ts";
export type { ReplyRef, ThreadMessage } from "./messaging/thread.ts";
export type { DeliveryState } from "./messaging/deliveryState.ts";
export type {
  OwnReactionDelivery,
  ReactionChip,
} from "./messaging/reactions.ts";

// Mentions in message text
export {
  type MentionName,
  type MentionSegment,
  mentionsToText,
  NO_MENTION_NAMES,
  parseMentions,
  textMentionsNode,
} from "./messaging/mentions.ts";

// Message filter entries
export {
  type FilterEntry,
  type FilterEntryError,
  type FilterMatcher,
  type FilterState,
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
