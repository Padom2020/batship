// ZK Proof generation for Battleship
// Uses Noir + Barretenberg (bb.js) to generate real proofs in the browser

import { Noir } from "@noir-lang/noir_js";


// Lazily initialised singletons — only load WASM once
let _noir = null;
let _backend = null;
let _poseidon2 = null;

async function getPoseidon2() {
  if (!_poseidon2) {
    try {
      const circom = await import("circomlibjs");
      const builder =
        circom.buildPoseidon2 ||
        circom.buildPoseidon ||
        circom.buildPoseidonWasm ||
        circom.buildPoseidonHash ||
        circom.poseidon ||
        circom.default?.buildPoseidon2 ||
        circom.default?.buildPoseidon ||
        circom.default;

      if (!builder || typeof builder !== "function") {
        throw new Error("No buildPoseidon function found in circomlibjs");
      }

      _poseidon2 = await builder();
    } catch (e) {
      throw new Error("Failed to load circomlibjs buildPoseidon: " + (e && e.message ? e.message : String(e)));
    }
  }
  return _poseidon2;
}

async function getProver() {
  if (_noir && _backend) return { noir: _noir, backend: _backend };

  const res = await fetch("/battleship.json");
  if (!res.ok) throw new Error("Circuit artifact not found at /battleship.json");
  const circuit = await res.json();

  // Dynamically import the Barretenberg bindings and try a few common export names
  let BackendCtor = null;
  try {
    const bb = await import("@aztec/bb.js");
    const keys = Object.keys(bb);
    // common export variations: UltraPlonkBackend, UltraPlonk, default exports, etc.
    BackendCtor = bb.UltraPlonkBackend || bb.UltraPlonk || bb.default?.UltraPlonkBackend || bb.default?.UltraPlonk || bb.Backend || bb.default;
    if (!BackendCtor) {
      throw new Error("No suitable backend constructor found in @aztec/bb.js exports: " + keys.join(", "));
    }
  } catch (e) {
    throw new Error("Failed to load @aztec/bb.js: " + (e && e.message ? e.message : String(e)));
  }

  _backend = new BackendCtor(circuit.bytecode);
  _noir = new Noir(circuit, _backend);

  return { noir: _noir, backend: _backend };
}

/**
 * Hash a board + salt using Poseidon2 — matches the Noir circuit exactly.
 */
export async function hashBoard(board, salt) {
  const poseidon2 = await getPoseidon2();

  const inputs = [
    ...board.map((cell) => BigInt(cell)),
    salt,
  ];

  // Try several common APIs returned by different Poseidon builders:
  // - function(inputs) -> field
  // - function(inputs, len) -> field (variable-length)
  // - { hash: (inputs, len) } or { poseidon: fn }
  let hashRes;
  const len = inputs.length;

  try {
    if (typeof poseidon2 === "function") {
      // Prefer variable-length form if supported
      try {
        hashRes = await poseidon2(inputs, len);
      } catch (e) {
        hashRes = await poseidon2(inputs);
      }
    } else if (poseidon2 && typeof poseidon2.hash === "function") {
      hashRes = await poseidon2.hash(inputs, len);
    } else if (poseidon2 && typeof poseidon2.poseidon === "function") {
      try {
        hashRes = await poseidon2.poseidon(inputs, len);
      } catch (e) {
        hashRes = await poseidon2.poseidon(inputs);
      }
    } else if (poseidon2 && typeof poseidon2.F === "object" && typeof poseidon2.F.toObject === "function") {
      // Some builders return low-level F/poseidon functions; try calling default export
      try {
        hashRes = await poseidon2(inputs, len);
      } catch (e) {
        // give a helpful error when the builder doesn't support this call
        throw new Error("Invalid poseidon size or unsupported API: " + (e && e.message ? e.message : String(e)));
      }
    } else {
      throw new Error("Unrecognized poseidon builder API");
    }
  } catch (err) {
    // Surface a clearer error for debugging
    throw new Error("Poseidon hash failed: " + (err && err.message ? err.message : String(err)));
  }

  // Normalize result to BigInt if possible
  if (typeof hashRes === "bigint") return hashRes;
  if (typeof hashRes === "number") return BigInt(hashRes);
  if (hashRes && typeof hashRes === "object") {
    // If circom-style field object with toString or toBigInt
    if (typeof hashRes.toString === "function") {
      try {
        return BigInt(hashRes.toString());
      } catch (e) {
        // fallthrough
      }
    }
    if (poseidon2 && poseidon2.F && typeof poseidon2.F.toObject === "function") {
      try {
        return BigInt(poseidon2.F.toObject(hashRes));
      } catch (e) {
        // fallthrough
      }
    }
  }

  throw new Error("Unable to normalize Poseidon hash result to BigInt");
}

/**
 * Generate a real ZK proof that a hit/miss answer is consistent with the committed board.
 */
export async function generateHitMissProof(input) {
  const { board, salt, commitment, coordinate, result } = input;

  console.log("// Loading Noir circuit and Barretenberg backend...");
  const { noir } = await getProver();

  const witnessInputs = {
    board: board.map((cell) => cell.toString()),
    salt: "0x" + salt.toString(16),
    commitment: "0x" + commitment.toString(16),
    coordinate: coordinate.toString(),
    result: result.toString(),
  };

  console.log("// Generating witness and proof (this may take a few seconds)...");
  const { witness } = await noir.execute(witnessInputs);
  const { proof, publicInputs } = await noir.generateProof(witness);

  // Convert proof bytes to hex in a browser-safe way (Buffer might not be present)
  const toHex = (b) => {
    const arr = b instanceof Uint8Array ? b : new Uint8Array(b);
    return "0x" + Array.from(arr).map((x) => x.toString(16).padStart(2, "0")).join("");
  };

  const proofHex = toHex(proof);
  console.log("✓ Proof generated");

  return {
    proof: proofHex,
    publicInputs: {
      commitment: commitment.toString(16),
      coordinate,
      result,
    },
  };
}
