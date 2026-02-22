import { Buffer } from "buffer";
import { Address } from "@stellar/stellar-sdk";
import {
  AssembledTransaction,
  Client as ContractClient,
  ClientOptions as ContractClientOptions,
  MethodOptions,
  Result,
  Spec as ContractSpec,
} from "@stellar/stellar-sdk/contract";
import type {
  u32,
  i32,
  u64,
  i64,
  u128,
  i128,
  u256,
  i256,
  Option,
  Timepoint,
  Duration,
} from "@stellar/stellar-sdk/contract";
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
} as const


export interface Client {
  /**
   * Construct and simulate a check_win transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Check if there's a winner
   */
  check_win: (options?: MethodOptions) => Promise<AssembledTransaction<Option<string>>>

  /**
   * Construct and simulate a create_game transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Create a new game with two players and their board commitments
   */
  create_game: ({player1, player2, commitment1, commitment2}: {player1: string, player2: string, commitment1: Buffer, commitment2: Buffer}, options?: MethodOptions) => Promise<AssembledTransaction<string>>

  /**
   * Construct and simulate a submit_move transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Submit a move (coordinate) to attack
   */
  submit_move: ({attacker, coordinate}: {attacker: string, coordinate: u32}, options?: MethodOptions) => Promise<AssembledTransaction<string>>

  /**
   * Construct and simulate a verify_response transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Verify a ZK proof and record the hit/miss result
   */
  verify_response: ({defender, coordinate, result, proof}: {defender: string, coordinate: u32, result: u32, proof: Buffer}, options?: MethodOptions) => Promise<AssembledTransaction<string>>

}
export class Client extends ContractClient {
  static async deploy<T = Client>(
    /** Options for initializing a Client as well as for calling a method, with extras specific to deploying. */
    options: MethodOptions &
      Omit<ContractClientOptions, "contractId"> & {
        /** The hash of the Wasm blob, which must already be installed on-chain. */
        wasmHash: Buffer | string;
        /** Salt used to generate the contract's ID. Passed through to {@link Operation.createCustomContract}. Default: random. */
        salt?: Buffer | Uint8Array;
        /** The format used to decode `wasmHash`, if it's provided as a string. */
        format?: "hex" | "base64";
      }
  ): Promise<AssembledTransaction<T>> {
    return ContractClient.deploy(null, options)
  }
  constructor(public readonly options: ContractClientOptions) {
    super(
      new ContractSpec([ "AAAAAAAAABlDaGVjayBpZiB0aGVyZSdzIGEgd2lubmVyAAAAAAAACWNoZWNrX3dpbgAAAAAAAAAAAAABAAAD6AAAABM=",
        "AAAAAAAAAD5DcmVhdGUgYSBuZXcgZ2FtZSB3aXRoIHR3byBwbGF5ZXJzIGFuZCB0aGVpciBib2FyZCBjb21taXRtZW50cwAAAAAAC2NyZWF0ZV9nYW1lAAAAAAQAAAAAAAAAB3BsYXllcjEAAAAAEwAAAAAAAAAHcGxheWVyMgAAAAATAAAAAAAAAAtjb21taXRtZW50MQAAAAAOAAAAAAAAAAtjb21taXRtZW50MgAAAAAOAAAAAQAAABE=",
        "AAAAAAAAACRTdWJtaXQgYSBtb3ZlIChjb29yZGluYXRlKSB0byBhdHRhY2sAAAALc3VibWl0X21vdmUAAAAAAgAAAAAAAAAIYXR0YWNrZXIAAAATAAAAAAAAAApjb29yZGluYXRlAAAAAAAEAAAAAQAAABE=",
        "AAAAAAAAADBWZXJpZnkgYSBaSyBwcm9vZiBhbmQgcmVjb3JkIHRoZSBoaXQvbWlzcyByZXN1bHQAAAAPdmVyaWZ5X3Jlc3BvbnNlAAAAAAQAAAAAAAAACGRlZmVuZGVyAAAAEwAAAAAAAAAKY29vcmRpbmF0ZQAAAAAABAAAAAAAAAAGcmVzdWx0AAAAAAAEAAAAAAAAAAVwcm9vZgAAAAAAAA4AAAABAAAAEQ==" ]),
      options
    )
  }
  public readonly fromJSON = {
    check_win: this.txFromJSON<Option<string>>,
        create_game: this.txFromJSON<string>,
        submit_move: this.txFromJSON<string>,
        verify_response: this.txFromJSON<string>
  }
}