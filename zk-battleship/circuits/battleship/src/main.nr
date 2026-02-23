use std::hash::poseidon2::Poseidon2;

fn main(
    // Private inputs (not revealed on-chain)
    board: [u8; 100],
    salt: Field,
    // Public inputs (visible on-chain, verified by contract)
    commitment: pub Field,
    coordinate: pub u8,
    result: pub u8  // 0 = miss, 1 = hit
) {
    // 1. Verify board + salt hashes to the on-chain commitment
    let mut hasher = Poseidon2::new(4);
    for i in 0..100 {
        hasher.absorb(board[i] as Field);
    }
    hasher.absorb(salt);
    let computed = hasher.squeeze();
    assert(computed == commitment, "Board commitment mismatch");

    // 2. Verify the hit/miss answer matches the private board
    assert(coordinate < 100, "Coordinate out of bounds");
    assert(result <= 1, "Result must be 0 or 1");
    assert(board[coordinate as u32] == result, "Hit/miss answer is incorrect");
}

#[test]
fn test_hit() {
    let mut board: [u8; 100] = [0; 100];
    board[42] = 1;
    let salt: Field = 12345;
    let mut hasher = Poseidon2::new(4);
    for i in 0..100 {
        hasher.absorb(board[i] as Field);
    }
    hasher.absorb(salt);
    let commitment = hasher.squeeze();
    main(board, salt, commitment, 42, 1);
}

#[test]
fn test_miss() {
    let mut board: [u8; 100] = [0; 100];
    board[42] = 1;
    let salt: Field = 99999;
    let mut hasher = Poseidon2::new(4);
    for i in 0..100 {
        hasher.absorb(board[i] as Field);
    }
    hasher.absorb(salt);
    let commitment = hasher.squeeze();
    main(board, salt, commitment, 7, 0);
}
