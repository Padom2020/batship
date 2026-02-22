use std::hash::poseidon;

fn main(
    // Private inputs
    board: [u8; 100],
    salt: Field,
    // Public inputs
    commitment: Field,
    coordinate: u8,
    result: u8  // 0 = miss, 1 = hit
) {
    // 1. Verify board hashes to commitment
    let board_fields: [Field; 100] = board.map(|cell| cell as Field);
    let computed = poseidon(board_fields, salt);
    assert(computed == commitment, "Board commitment mismatch");
    
    // 2. Verify the hit/miss answer is correct
    assert(coordinate < 100, "Coordinate out of bounds");
    assert(result <= 1, "Result must be 0 or 1");
    assert(board[coordinate as u32] == result, "Hit/miss answer incorrect");
}
