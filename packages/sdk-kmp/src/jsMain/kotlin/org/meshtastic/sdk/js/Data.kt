@file:OptIn(ExperimentalJsExport::class)

package org.meshtastic.sdk.js

import org.khronos.webgl.Uint8Array
import org.meshtastic.proto.NodeInfo
import org.meshtastic.sdk.NodeChange
import org.meshtastic.sdk.SendFailure
import org.meshtastic.sdk.SendOutcome
import kotlin.js.ExperimentalJsExport
import kotlin.js.JsExport
import kotlin.js.Promise

/**
 * One change to the node database. `snapshot` carries `nodes`, `added` and
 * `updated` carry `node` (an encoded `NodeInfo`), `removed`, `went-offline`
 * and `came-online` carry `nodeNum`.
 */
@JsExport
external interface NodeChangeJs {
    val kind: String
    val nodes: Array<Uint8Array>?
    val node: Uint8Array?
    /** The node's number, unsigned; see [toJsUint32]. */
    val nodeNum: Double
}

/** Terminal state of a sent packet. */
@JsExport
external interface SendOutcomeJs {
    /** The packet's id, the same number [SendHandleJs.id] gave. */
    val id: Double
    val ok: Boolean
    val reason: String?
}

/** A packet handed to the SDK: its id straight away, its outcome once the mesh answers. */
@JsExport
external interface SendHandleJs {
    /**
     * The packet's id, unsigned: the `request_id` of the routing ACK the mesh sends back
     * for it, in the form the web reads that packet.
     */
    val id: Double
    val outcome: Promise<SendOutcomeJs>
}

/**
 * A uint32 as the web app compares it. Kotlin `Int`s reach JavaScript as signed numbers,
 * but packet ids and node numbers are uint32 on the wire, and the web decodes every packet
 * and node it receives with protobuf-es, which writes them unsigned. A handle id handed out
 * as `-1551343342` never matched the routing ACK whose `request_id` reads `2743623954`, so
 * the facade hands out the unsigned form throughout, as [MeshtasticClient.myNodeNum] does.
 */
internal fun Int.toJsUint32(): Double = toUInt().toDouble()

internal fun NodeInfo.encodeJs(): Uint8Array = NodeInfo.ADAPTER.encode(this).toUint8Array()

internal fun NodeChange.toJs(): NodeChangeJs {
    val change = jso<dynamic>()
    change.nodes = null
    change.node = null
    change.nodeNum = 0.0
    when (this) {
        is NodeChange.Snapshot -> {
            change.kind = "snapshot"
            change.nodes = nodes.values.map { it.encodeJs() }.toTypedArray()
        }
        is NodeChange.Added -> {
            change.kind = "added"
            change.node = node.encodeJs()
            change.nodeNum = node.num.toJsUint32()
        }
        is NodeChange.Updated -> {
            change.kind = "updated"
            change.node = node.encodeJs()
            change.nodeNum = node.num.toJsUint32()
        }
        is NodeChange.Removed -> {
            change.kind = "removed"
            change.nodeNum = nodeId.raw.toJsUint32()
        }
        is NodeChange.WentOffline -> {
            change.kind = "went-offline"
            change.nodeNum = nodeId.raw.toJsUint32()
        }
        is NodeChange.CameOnline -> {
            change.kind = "came-online"
            change.nodeNum = nodeId.raw.toJsUint32()
        }
    }
    return change.unsafeCast<NodeChangeJs>()
}

internal fun SendOutcome.toJs(id: Double): SendOutcomeJs {
    val outcome = jso<dynamic>()
    outcome.id = id
    outcome.ok = this is SendOutcome.Success
    outcome.reason = when (this) {
        SendOutcome.Success -> null
        is SendOutcome.Failure -> reason.kind()
    }
    return outcome.unsafeCast<SendOutcomeJs>()
}

internal fun SendFailure.kind(): String = when (this) {
    SendFailure.NoRoute -> "no-route"
    SendFailure.MaxRetransmit -> "max-retransmit"
    SendFailure.Timeout -> "timeout"
    SendFailure.DutyCycleLimit -> "duty-cycle-limit"
    SendFailure.RateLimited -> "RATE_LIMIT_EXCEEDED"
    SendFailure.Disconnected -> "disconnected"
    SendFailure.HandshakeFailed -> "handshake-failed"
    SendFailure.Cancelled -> "cancelled"
    SendFailure.IdCollision -> "id-collision"
    SendFailure.AckTimeout -> "ack-timeout"
    SendFailure.QueueFull -> "queue-full"
    is SendFailure.QueueRejected -> "queue-rejected"
    is SendFailure.Other -> routingError.name
    is SendFailure.Unknown -> message
}
