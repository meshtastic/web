import { describe, expect, it } from "vitest";
import {
  type RemoteAdminListInput,
  remoteAdminEntries,
} from "./remoteAdminList.ts";

const LOCAL = 0x1111;
const GARAGE = 0x2222;
const KITCHEN = 0x3333;
const KEY = new Uint8Array([1, 2, 3]);

const list = (input: Partial<RemoteAdminListInput>) =>
  remoteAdminEntries({
    confirmed: [],
    directRadios: [],
    heardNodes: [
      { num: GARAGE, names: { longName: "Garage" }, publicKey: KEY },
      { num: KITCHEN, names: { longName: "Kitchen" }, publicKey: KEY },
    ],
    myNodeNum: LOCAL,
    localPublicKey: KEY,
    managingNodeNum: undefined,
    fallbackName: (suffix) => `Meshtastic ${suffix}`,
    ...input,
  });

const summarize = (input: Partial<RemoteAdminListInput>) =>
  list(input).map(({ name, access, managing }) => ({ name, access, managing }));

describe("remoteAdminEntries", () => {
  it("lists confirmed nodes first, then direct radios worth checking", () => {
    expect(summarize({ confirmed: [GARAGE], directRadios: [KITCHEN] })).toEqual(
      [
        { name: "Garage", access: "confirmed", managing: false },
        { name: "Kitchen", access: "unchecked", managing: false },
      ],
    );
  });

  it("marks the node whose settings are open", () => {
    expect(summarize({ confirmed: [GARAGE], managingNodeNum: GARAGE })).toEqual(
      [{ name: "Garage", access: "confirmed", managing: true }],
    );
  });

  it("names a confirmed node not heard lately by its id", () => {
    expect(summarize({ confirmed: [0xabcd] })).toEqual([
      { name: "Meshtastic ABCD", access: "confirmed", managing: false },
    ]);
  });

  it("lists a confirmed radio once, not again as unchecked", () => {
    expect(
      summarize({ confirmed: [GARAGE], directRadios: [GARAGE, GARAGE] }),
    ).toEqual([{ name: "Garage", access: "confirmed", managing: false }]);
  });

  it("never offers the connected radio itself", () => {
    expect(summarize({ directRadios: [LOCAL] })).toEqual([]);
  });

  it("skips radios not heard on the mesh", () => {
    expect(summarize({ directRadios: [0xabcd] })).toEqual([]);
  });

  it("skips radios whose public key isn't known yet", () => {
    expect(
      summarize({
        directRadios: [GARAGE],
        heardNodes: [{ num: GARAGE }],
      }),
    ).toEqual([]);
  });

  it("skips radios not reported yet (node number 0)", () => {
    expect(summarize({ directRadios: [0] })).toEqual([]);
  });

  it("offers no checks without a key pair on the connected radio", () => {
    expect(
      summarize({
        confirmed: [GARAGE],
        directRadios: [KITCHEN],
        localPublicKey: new Uint8Array(),
      }),
    ).toEqual([{ name: "Garage", access: "confirmed", managing: false }]);
  });
});
