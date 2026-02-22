import { Buffer } from "buffer";
import { Client as ContractClient, Spec as ContractSpec, } from "@stellar/stellar-sdk/contract";
export * from "@stellar/stellar-sdk";
export * as contract from "@stellar/stellar-sdk/contract";
export * as rpc from "@stellar/stellar-sdk/rpc";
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
export class Client extends ContractClient {
    options;
    static async deploy(
    /** Options for initializing a Client as well as for calling a method, with extras specific to deploying. */
    options) {
        return ContractClient.deploy(null, options);
    }
    constructor(options) {
        super(new ContractSpec(["AAAAAAAAABlDaGVjayBpZiB0aGVyZSdzIGEgd2lubmVyAAAAAAAACWNoZWNrX3dpbgAAAAAAAAAAAAABAAAD6AAAABM=",
            "AAAAAAAAAD5DcmVhdGUgYSBuZXcgZ2FtZSB3aXRoIHR3byBwbGF5ZXJzIGFuZCB0aGVpciBib2FyZCBjb21taXRtZW50cwAAAAAAC2NyZWF0ZV9nYW1lAAAAAAQAAAAAAAAAB3BsYXllcjEAAAAAEwAAAAAAAAAHcGxheWVyMgAAAAATAAAAAAAAAAtjb21taXRtZW50MQAAAAAOAAAAAAAAAAtjb21taXRtZW50MgAAAAAOAAAAAQAAABE=",
            "AAAAAAAAACRTdWJtaXQgYSBtb3ZlIChjb29yZGluYXRlKSB0byBhdHRhY2sAAAALc3VibWl0X21vdmUAAAAAAgAAAAAAAAAIYXR0YWNrZXIAAAATAAAAAAAAAApjb29yZGluYXRlAAAAAAAEAAAAAQAAABE=",
            "AAAAAAAAADBWZXJpZnkgYSBaSyBwcm9vZiBhbmQgcmVjb3JkIHRoZSBoaXQvbWlzcyByZXN1bHQAAAAPdmVyaWZ5X3Jlc3BvbnNlAAAAAAQAAAAAAAAACGRlZmVuZGVyAAAAEwAAAAAAAAAKY29vcmRpbmF0ZQAAAAAABAAAAAAAAAAGcmVzdWx0AAAAAAAEAAAAAAAAAAVwcm9vZgAAAAAAAA4AAAABAAAAEQ=="]), options);
        this.options = options;
    }
    fromJSON = {
        check_win: (this.txFromJSON),
        create_game: (this.txFromJSON),
        submit_move: (this.txFromJSON),
        verify_response: (this.txFromJSON)
    };
}
