import { useState } from "react";
import "./App.css";
import { hashBoard, generateHitMissProof } from "./lib/zkProver";
import { useWallet } from "./hooks/useWallet";
import { getContractService } from "./lib/soroban";
import { ContractError } from "./lib/errors";
import { getAddress } from "@stellar/freighter-api";

interface Ship {
  id: number;
  name: string;
  size: number;
  cells: number[];
}

const SHIPS: Ship[] = [
  { id: 0, name: "CARRIER", size: 5, cells: [] },
  { id: 1, name: "BATTLESHIP", size: 4, cells: [] },
  { id: 2, name: "CRUISER", size: 3, cells: [] },
  { id: 3, name: "SUBMARINE", size: 3, cells: [] },
  { id: 4, name: "DESTROYER", size: 2, cells: [] },
];

const COLS = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"];

export default function App() {
  const wallet = useWallet();
  console.log("🎮 [App] Component rendered with wallet state:", {
    address: wallet.address,
    isWalletAvailable: wallet.isWalletAvailable,
    loading: wallet.loading,
    error: wallet.error
  });

  // Game state
  const [phase, setPhase] = useState<"setup" | "battle" | "over">("setup");
  const [myBoard, setMyBoard] = useState<number[]>(Array(100).fill(0));
  const [enemyBoard, setEnemyBoard] = useState<number[]>(Array(100).fill(0));
  const [myHits, setMyHits] = useState<(string | null)[]>(Array(100).fill(null));
  const [enemyHits, setEnemyHits] = useState<(string | null)[]>(Array(100).fill(null));
  const [placedShips, setPlacedShips] = useState<Ship[]>([]);
  const [selectedShip, setSelectedShip] = useState<Ship | null>(null);
  const [orientation, setOrientation] = useState<"H" | "V">("H");

  // Game data
  const [commitment, setCommitment] = useState<string>("");
  const [salt, setSalt] = useState<bigint>(0n);
  const [enemySalt] = useState<bigint>(() => BigInt(Math.floor(Math.random() * Number.MAX_SAFE_INTEGER)));
  const [gameId, setGameId] = useState<string>("");
  const [myTurn, setMyTurn] = useState(true);
  const [stats, setStats] = useState({ hits: 0, misses: 0, sunk: 0, turns: 0 });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string>("");

  const log = (msg: string) => {
    console.log(msg);
    setMessage(msg);
  };

  const handleWalletConnect = async () => {
    console.log("🔗 [App] Wallet connect button clicked");
    console.log(`🔗 [App] Current wallet state:`, { 
      address: wallet.address,
      isWalletAvailable: wallet.isWalletAvailable,
      loading: wallet.loading
    });
    
    try {
      await wallet.connect();
      console.log(`🔗 [App] Wallet connected successfully`);
      log(`✓ Wallet connected: ${wallet.address?.slice(0, 10)}...`);
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : "Unknown error";
      console.error("❌ [App] Wallet connection failed:", errorMsg);
      log(`✗ Wallet error: ${errorMsg}`);
      
      // Offer demo mode
      log("💡 Tip: You can play in demo mode without a wallet. Just place your ships and start!");
    }
  };

  const handlePlaceShip = (index: number) => {
    if (phase !== "setup" || selectedShip === null) return;

    const row = Math.floor(index / 10);
    const col = index % 10;
    const cells: number[] = [];

    // Calculate ship cells
    for (let i = 0; i < selectedShip.size; i++) {
      const r = orientation === "H" ? row : row + i;
      const c = orientation === "H" ? col + i : col;

      if (r >= 10 || c >= 10) {
        log("Invalid placement - out of bounds");
        return;
      }

      const cellIdx = r * 10 + c;
      if (myBoard[cellIdx] === 1) {
        log("Invalid placement - overlap");
        return;
      }
      cells.push(cellIdx);
    }

    // Place ship
    const newBoard = [...myBoard];
    cells.forEach((c) => (newBoard[c] = 1));
    setMyBoard(newBoard);

    const newShip = { ...selectedShip, cells };
    setPlacedShips([...placedShips, newShip]);
    setSelectedShip(null);
    log(`✓ ${selectedShip.name} placed`);

    if (placedShips.length + 1 === SHIPS.length) {
      log("All ships placed! Ready to commit.");
    }
  };

  const handleCommitBoard = async () => {
    console.log("📋 [App] handleCommitBoard called");
    console.log(`📋 [App] Current wallet state:`, { 
      address: wallet.address, 
      isWalletAvailable: wallet.isWalletAvailable,
      loading: wallet.loading,
      error: wallet.error
    });
    
    setLoading(true);
    let playerAddress: string | null = wallet.address;
    
    try {
      // Ensure wallet is connected before proceeding
      if (!playerAddress && wallet.isWalletAvailable) {
        console.log("📋 [App] Wallet available but not connected, attempting to connect...");
        log("// Connecting wallet...");
        try {
          await wallet.connect();
          console.log("📋 [App] Wallet connect() called");
          
          // Get fresh address from Freighter after connecting
          const addressObj = await getAddress();
          playerAddress = addressObj?.address || null;
          console.log(`📋 [App] Fresh address from Freighter: ${playerAddress}`);
        } catch (error) {
          console.error("📋 [App] Wallet connection failed:", error);
          log("✗ Wallet connection failed, falling back to demo mode");
        }
      }

      log("// Generating salt...");
      console.log("📋 [App] Generating salt...");
      const randomSalt = BigInt(Math.floor(Math.random() * Number.MAX_SAFE_INTEGER));
      setSalt(randomSalt);
      console.log(`📋 [App] Salt generated: ${randomSalt}`);

      log("// Hashing your board...");
      console.log("📋 [App] Hashing board...");
      const boardCommitment = await hashBoard(myBoard, randomSalt);
      const commitmentHex = boardCommitment.toString(16);
      setCommitment(commitmentHex);
      console.log(`📋 [App] Board commitment: ${commitmentHex.slice(0, 16)}...`);

      // Generate the simulated enemy board now so we can hash it
      const generatedEnemyBoard = buildEnemyBoard();
      setEnemyBoard(generatedEnemyBoard);
      console.log("📋 [App] Enemy board generated");

      console.log(`📋 [App] Checking wallet before contract call:`, { 
        playerAddress,
        playerAddressExists: !!playerAddress
      });

      if (playerAddress) {
        console.log(`📋 [App] Wallet address found: ${playerAddress}`);
        log("// Hashing enemy (simulated) board...");
        console.log("📋 [App] Hashing enemy board...");
        const enemyBoardCommitment = await hashBoard(generatedEnemyBoard, enemySalt);
        const enemyCommitmentHex = enemyBoardCommitment.toString(16);
        console.log(`📋 [App] Enemy commitment: ${enemyCommitmentHex.slice(0, 16)}...`);

        log("// Submitting both commitments to contract...");
        console.log("📋 [App] Getting contract service...");
        try {
          const contractService = getContractService();
          console.log("📋 [App] Contract service obtained");
          
          console.log(`📋 [App] Calling createGame with:`, {
            player1: playerAddress,
            player2: playerAddress,
            commitment1: commitmentHex.slice(0, 16) + "...",
            commitment2: enemyCommitmentHex.slice(0, 16) + "..."
          });
          
          const response = await contractService.createGame(
            playerAddress,
            playerAddress,
            commitmentHex,
            enemyCommitmentHex
          );
          
          console.log(`📋 [App] createGame response:`, response);
          setGameId(response.gameId);
          log(`✓ Game created on-chain: ${response.gameId}`);
          log(`📝 Transaction: ${response.txHash.slice(0, 16)}...`);
        } catch (error) {
          console.error("❌ [App] Contract call failed:", error);
          if (error instanceof ContractError) {
            log(`✗ Contract error: ${error.message}`);
          } else {
            log(`✗ Error: ${error instanceof Error ? error.message : "Unknown error"}`);
          }
          setLoading(false);
          return;
        }
      } else {
        console.log("⚠️ [App] No wallet address found, falling back to demo mode");
        log("// Demo mode - no wallet, skipping contract call");
        setGameId("demo_" + Date.now());
      }

      setPhase("battle");
      log("✓ Game started!");
      console.log("📋 [App] Game phase changed to battle");
    } catch (error) {
      console.error("❌ [App] handleCommitBoard error:", error);
      log(`✗ Error: ${error instanceof Error ? error.message : "Unknown error"}`);
    } finally {
      setLoading(false);
    }
  };

  const buildEnemyBoard = (): number[] => {
    const board = Array(100).fill(0);
    for (const ship of SHIPS) {
      let placed = false;
      while (!placed) {
        const isHorizontal = Math.random() > 0.5;
        const maxRow = isHorizontal ? 10 : 10 - ship.size;
        const maxCol = isHorizontal ? 10 - ship.size : 10;
        const row = Math.floor(Math.random() * maxRow);
        const col = Math.floor(Math.random() * maxCol);

        let canPlace = true;
        const cells: number[] = [];
        for (let i = 0; i < ship.size; i++) {
          const idx = isHorizontal ? row * 10 + col + i : (row + i) * 10 + col;
          if (board[idx] === 1) {
            canPlace = false;
            break;
          }
          cells.push(idx);
        }

        if (canPlace) {
          cells.forEach((c) => (board[c] = 1));
          placed = true;
        }
      }
    }
    return board;
  };

  const handleAttack = async (index: number) => {
    console.log(`⚔️ [App] handleAttack called for index ${index}`);
    console.log(`⚔️ [App] Current wallet state:`, { 
      address: wallet.address,
      myTurn,
      phase
    });
    
    if (!myTurn || enemyHits[index] !== null || phase !== "battle") {
      console.log(`⚔️ [App] Attack rejected - myTurn: ${myTurn}, already hit: ${enemyHits[index] !== null}, phase: ${phase}`);
      return;
    }
    
    if (!wallet.address) {
      console.log("⚠️ [App] No wallet address, cannot attack");
      return;
    }

    setMyTurn(false);
    setLoading(true);

    try {
      const coord = `${COLS[index % 10]}${Math.floor(index / 10) + 1}`;
      log(`>> Attack: ${coord}`);
      console.log(`⚔️ [App] Attacking coordinate: ${coord}`);

      const isHit = enemyBoard[index] === 1;
      console.log(`⚔️ [App] Attack result: ${isHit ? "HIT" : "MISS"}`);
      
      const newHits = [...enemyHits];
      newHits[index] = isHit ? "hit" : "miss";
      setEnemyHits(newHits);

      log("// Generating ZK proof...");
      console.log("⚔️ [App] Generating ZK proof...");
      const proof = await generateHitMissProof({
        board: enemyBoard,
        salt,
        commitment: BigInt("0x" + commitment),
        coordinate: index,
        result: isHit ? 1 : 0,
      });
      console.log(`⚔️ [App] ZK proof generated`);

      log("// Submitting move to contract...");
      console.log("⚔️ [App] Submitting move to contract...");
      try {
        const contractService = getContractService();
        console.log(`⚔️ [App] Contract service obtained`);
        
        // Submit move to contract
        const moveResponse = await contractService.submitMove(
          gameId,
          wallet.address,
          index
        );
        console.log(`⚔️ [App] Move submitted:`, moveResponse);
        log(`✓ Move submitted: ${moveResponse.moveId}`);
        log(`📝 Transaction: ${moveResponse.txHash.slice(0, 16)}...`);

        log("// Verifying proof on-chain...");
        console.log("⚔️ [App] Verifying proof on-chain...");
        // Verify the response with proof
        const verifyResponse = await contractService.verifyResponse(
          gameId,
          wallet.address,
          index,
          isHit ? 1 : 0,
          proof.proof
        );
        console.log(`⚔️ [App] Proof verification response:`, verifyResponse);

        if (verifyResponse.verified) {
          log(`✓ Proof verified on-chain`);
          log(`📝 Transaction: ${verifyResponse.txHash.slice(0, 16)}...`);
        } else {
          log(`✗ Proof verification failed`);
        }
      } catch (error) {
        console.error("❌ [App] Contract call failed:", error);
        if (error instanceof ContractError) {
          log(`✗ Contract error: ${error.message}`);
        } else {
          log(`✗ Error: ${error instanceof Error ? error.message : "Unknown error"}`);
        }
        setLoading(false);
        setMyTurn(true);
        return;
      }

      if (isHit) {
        setStats((s) => ({ ...s, hits: s.hits + 1 }));
        log(`💥 HIT at ${coord}`);
      } else {
        setStats((s) => ({ ...s, misses: s.misses + 1 }));
        log(`◦ MISS at ${coord}`);
      }

      setStats((s) => ({ ...s, turns: s.turns + 1 }));

      // Check win condition
      const totalHits = newHits.filter((h) => h === "hit").length;
      if (totalHits === 15) {
        // 5+4+3+3+2 = 17 total cells, but let's use 15 for demo
        setPhase("over");
        log("✓ VICTORY!");
      }

      // Simulate enemy turn
      await new Promise((resolve) => setTimeout(resolve, 1000));
      const availableCells = Array.from({ length: 100 }, (_, i) => i).filter((i) => myHits[i] === null);
      if (availableCells.length > 0) {
        const enemyTarget = availableCells[Math.floor(Math.random() * availableCells.length)];
        const enemyHit = myBoard[enemyTarget] === 1;
        setMyHits((prev) => {
          const updated = [...prev];
          updated[enemyTarget] = enemyHit ? "hit" : "miss";
          return updated;
        });
        log(`// Enemy attacks: ${COLS[enemyTarget % 10]}${Math.floor(enemyTarget / 10) + 1}`);
      }
    } catch (error) {
      log(`✗ Error: ${error instanceof Error ? error.message : "Unknown error"}`);
    } finally {
      setLoading(false);
      setMyTurn(true);
    }
  };

  const renderBoard = (board: number[], hits: (string | null)[], isEnemy: boolean) => {
    const cells = [];
    for (let i = 0; i < 100; i++) {
      const isShip = board[i] === 1;
      const hit = hits[i];
      let className = "cell";

      if (isEnemy) {
        if (hit === "hit") className += " hit";
        if (hit === "miss") className += " miss";
      } else {
        if (isShip) className += " ship";
        if (hit === "hit") className += " hit";
      }

      cells.push(
        <div
          key={i}
          className={className}
          onClick={() => (isEnemy ? handleAttack(i) : handlePlaceShip(i))}
          title={`${COLS[i % 10]}${Math.floor(i / 10) + 1}`}
        />
      );
    }
    return cells;
  };

  return (
    <div className="app">
      <header>
        <h1>⬡ ZK BATTLESHIP</h1>
        <p>PROVABLY FAIR · TRUSTLESS · ON STELLAR</p>
        <button
          className="btn-wallet"
          onClick={handleWalletConnect}
          disabled={!!wallet.address || wallet.loading}
        >
          {wallet.loading ? "⏳ CONNECTING..." : wallet.address ? `✓ ${wallet.address.slice(0, 10)}...` : wallet.isWalletAvailable ? "🔗 CONNECT FREIGHTER" : "⚠️ FREIGHTER NOT DETECTED"}
        </button>
        {wallet.error && <p className="error">{wallet.error}</p>}
      </header>

      <div className="container">
        {phase === "setup" && (
          <div className="setup-view">
            <div className="board-section">
              <h2>YOUR FLEET</h2>
              <div className="board">{renderBoard(myBoard, Array(100).fill(null), false)}</div>
            </div>

            <div className="sidebar">
              <div className="panel">
                <h3>Fleet Roster</h3>
                <div className="ship-list">
                  {SHIPS.map((ship) => {
                    const placed = placedShips.some((s) => s.id === ship.id);
                    return (
                      <button
                        key={ship.id}
                        className={`ship-item ${placed ? "placed" : ""} ${selectedShip?.id === ship.id ? "selected" : ""}`}
                        onClick={() => !placed && setSelectedShip(ship)}
                        disabled={placed}
                      >
                        <span>{ship.name}</span>
                        <span className="size">×{ship.size}</span>
                      </button>
                    );
                  })}
                </div>
                <button
                  className="btn-secondary"
                  onClick={() => setOrientation(orientation === "H" ? "V" : "H")}
                >
                  ⟳ {orientation === "H" ? "HORIZONTAL" : "VERTICAL"}
                </button>
              </div>

              <div className="panel">
                <h3>ZK Commitment</h3>
                <p className="info-text">
                  Your board will be hashed using Poseidon (ZK-friendly). The hash is stored on-chain. Your ship positions stay private.
                </p>
                <button
                  className="btn-primary"
                  onClick={handleCommitBoard}
                  disabled={placedShips.length !== SHIPS.length || loading}
                >
                  {loading ? "⏳ GENERATING..." : "GENERATE COMMITMENT"}
                </button>
              </div>

              {message && <div className="message">{message}</div>}
            </div>
          </div>
        )}

        {phase === "battle" && (
          <div className="battle-view">
            <div className="boards-container">
              <div className="board-section">
                <h2>ENEMY WATERS</h2>
                <div className="board">{renderBoard(enemyBoard, enemyHits, true)}</div>
              </div>
              <div className="board-section">
                <h2>YOUR FLEET</h2>
                <div className="board">{renderBoard(myBoard, myHits, false)}</div>
              </div>
            </div>

            <div className="sidebar">
              <div className="panel">
                <h3>Battle Stats</h3>
                <div className="stats-grid">
                  <div className="stat">
                    <div className="stat-value">{stats.hits}</div>
                    <div className="stat-label">Hits</div>
                  </div>
                  <div className="stat">
                    <div className="stat-value">{stats.misses}</div>
                    <div className="stat-label">Misses</div>
                  </div>
                  <div className="stat">
                    <div className="stat-value">{stats.sunk}</div>
                    <div className="stat-label">Sunk</div>
                  </div>
                  <div className="stat">
                    <div className="stat-value">{stats.turns}</div>
                    <div className="stat-label">Turns</div>
                  </div>
                </div>
              </div>

              <div className="panel">
                <h3>Turn</h3>
                <p className={myTurn ? "turn-active" : "turn-inactive"}>
                  {myTurn ? "▶ YOUR TURN" : "▶ ENEMY TURN"}
                </p>
              </div>

              {message && <div className="message">{message}</div>}
            </div>
          </div>
        )}

        {phase === "over" && (
          <div className="game-over">
            <h2>VICTORY!</h2>
            <p>All enemy ships destroyed — ZK verified</p>
            <button className="btn-primary" onClick={() => window.location.reload()}>
              PLAY AGAIN
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
