package org.meshtastic.sdk.js

import org.meshtastic.proto.NodeInfo
import org.meshtastic.sdk.NodeChange
import org.meshtastic.sdk.NodeId
import org.meshtastic.sdk.SendOutcome
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull

/**
 * Packet ids and node numbers are uint32 on the wire and the web reads them unsigned, so the
 * facade must not hand them out as the negative half of a Kotlin `Int`.
 */
class Uint32JsTest {
    // 0xa3886112, top bit set: negative as an Int, too large for one as read from a packet.
    private val signedId = -1551343342
    private val unsignedId = 2_743_623_954.0

    // 0xacae7d85, a node number in the same position.
    private val signedNodeNum = -1397850747
    private val unsignedNodeNum = 2_897_116_549.0

    @Test
    fun a_negative_int_is_its_unsigned_value() {
        assertEquals(unsignedId, signedId.toJsUint32())
    }

    @Test
    fun a_small_int_is_unchanged() {
        assertEquals(42.0, 42.toJsUint32())
    }

    /** A node with only `num` set, encoded as field 1 holds 0xacae7d85. */
    private fun nodeInfo(): NodeInfo =
        NodeInfo.ADAPTER.decode(byteArrayOf(0x08, 0x85.toByte(), 0xFB.toByte(), 0xB9.toByte(), 0xE5.toByte(), 0x0A))

    @Test
    fun a_number_read_from_the_wire_is_its_unsigned_value() {
        // The wire runtime reads 0xacae7d85 back as a negative Int, the form the web cannot
        // compare against the unsigned number protobuf-es gives the same field.
        assertEquals(signedNodeNum, nodeInfo().num)
        assertEquals(unsignedNodeNum, nodeInfo().num.toJsUint32())
    }

    @Test
    fun an_added_node_carries_its_unsigned_number() {
        val change = NodeChange.Added(nodeInfo()).toJs()

        assertEquals("added", change.kind)
        assertEquals(unsignedNodeNum, change.nodeNum)
    }

    @Test
    fun a_removed_node_carries_its_unsigned_number() {
        val change = NodeChange.Removed(NodeId(signedNodeNum)).toJs()

        assertEquals("removed", change.kind)
        assertEquals(unsignedNodeNum, change.nodeNum)
        assertNull(change.node)
    }

    @Test
    fun a_change_without_a_node_numbers_none() {
        assertEquals(0.0, NodeChange.Snapshot(emptyMap()).toJs().nodeNum)
    }

    @Test
    fun an_outcome_names_its_packet_by_the_id_it_was_given() {
        val outcome = SendOutcome.Success.toJs(unsignedId)

        assertEquals(unsignedId, outcome.id)
        assertEquals(true, outcome.ok)
        assertNull(outcome.reason)
    }
}
