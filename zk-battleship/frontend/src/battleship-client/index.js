import { Buffer } from "buffer";
import * as StellarSDK from "stellar-sdk";

// Re-export everything from stellar-sdk for convenience
export * from "stellar-sdk";

// Extract contract utilities from stellar-sdk
const { Contract, Spec } = StellarSDK;

if (typeof window !== "undefined") {
  //@ts-ignore Buffer exists
  window.Buffer = window.Buffer || Buffer;
}

export const networks = {
  testnet: {
    networkPassphrase: "Test SDF Network ; September 2015",
    contractId: "CCHFSPDMDFKL5L5LHMKTNYNNDY2DYVNACVWNTYBJSYUZSGVXLMVYNXPW",
  }
};

// Contract specification (from Soroban contract)
const spec = new Spec([
  "AAAAAAAAABlDaGVjayBpZiB0aGVyZSdzIGEgd2lubmVyAAAAAAAACWNoZWNrX3dpbgAAAAAAAAAAAAABAAAD6AAAABM=",
  "AAAAAAAAAD5DcmVhdGUgYSBuZXcgZ2FtZSB3aXRoIHR3byBwbGF5ZXJzIGFuZCB0aGVpciBib2FyZCBjb21taXRtZW50cwAAAAAAC2NyZWF0ZV9nYW1lAAAAAAQAAAAAAAAAB3BsYXllcjEAAAAAEwAAAAAAAAAHcGxheWVyMgAAAAATAAAAAAAAAAtjb21taXRtZW50MQAAAAAOAAAAAAAAAAtjb21taXRtZW50MgAAAAAOAAAAAQAAABE=",
  "AAAAAAAAACRTdWJtaXQgYSBtb3ZlIChjb29yZGluYXRlKSB0byBhdHRhY2sAAAALc3VibWl0X21vdmUAAAAAAgAAAAAAAAAIYXR0YWNrZXIAAAATAAAAAAAAAApjb29yZGluYXRlAAAAAAAEAAAAAQAAABE=",
  "AAAAAAAAADBWZXJpZnkgYSBaSyBwcm9vZiBhbmQgcmVjb3JkIHRoZSBoaXQvbWlzcyByZXN1bHQAAAAPdmVyaWZ5X3Jlc3BvbnNlAAAAAAQAAAAAAAAACGRlZmVuZGVyAAAAEwAAAAAAAAAKY29vcmRpbmF0ZQAAAAAABAAAAAAAAAAGcmVzdWx0AAAAAAAEAAAAAAAAAAVwcm9vZgAAAAAAAA4AAAABAAAAEQ=="
]);

export class Client extends Contract {
  constructor(options) {
    super(spec, options);
  }
}
