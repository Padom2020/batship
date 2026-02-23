import { useState } from "react";
import "./App.css";
// Use the TypeScript mock prover for browser-friendly dev builds
import { hashBoard, generateHitMissProof } from "./lib/zkProver.ts";
import { submitCommitment, verifyResponse, checkWin } from "./lib/stellar";
import { useWallet } from "./hooks/useWallet";

const SHIPS = [
  { id: 0, name: "CARRIER", size: 5, cells: [] },
  { id: 1, name: "BATTLESHIP", size: 4, cells: [] },
  { id: 2, name: "CRUISER", size: 3, cells: [] },
  { id: 3, name: "SUBMARINE", size: 3, cells: [] },
  { id: 4, name: "DESTROYER", size: 2, cells: [] },
];

const COLS = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"];

export default function App() {
  const wallet = useWallet();

  const [phase, setPhase] = useState("setup");
  const [myBoard, setMyBoard] = useState(Array(100).fill(0));
  const [enemyBoard, setEnemyBoard] = useState(Array(100).fill(0));
  const [myHits, setMyHits] = useState(Array(100).fill(null));
  const [enemyHits, setEnemyHits] = useState(Array(100).fill(null));
  const [placedShips, setPlacedShips] = useState([]);
  const [selectedShip, setSelectedShip] = useState(null);
  const [orientation, setOrientation] = useState("H");

  const [commitment, setCommitment] = useState("");
  const [salt, setSalt] = useState(0n);
  const [enemySalt] = useState(() => BigInt(Math.floor(Math.random() * Number.MAX_SAFE_INTEGER)));
  const [gameId, setGameId] = useState("");
  const [myTurn, setMyTurn] = useState(true);
  const [stats, setStats] = useState({ hits: 0, misses: 0, sunk: 0, turns: 0 });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const log = (msg) => {
    console.log(msg);
    setMessage(msg);
  };

  const handleWalletConnect = async () => {
    try {
      await wallet.connect();
      log(`✓ Wallet connected: ${wallet.address?.slice(0, 10)}...`);
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : "Unknown error";
      log(`✗ Wallet error: ${errorMsg}`);
      log("💡 Tip: You can play in demo mode without a wallet. Just place your ships and start!");
    }
  };

  const handlePlaceShip = (index) => {
    if (phase !== "setup" || selectedShip === null) return;

    const row = Math.floor(index / 10);
    const col = index % 10;
    const cells = [];

    for (let i = 0; i < selectedShip.size; i++) {
      const r = orientation === "H" ? row : row + i;
      const c = orientation === "H" ? col + i : col;

      if (r >= 10 || c >= 10) { log("Invalid placement - out of bounds"); return; }

      const cellIdx = r * 10 + c;
      if (myBoard[cellIdx] === 1) { log("Invalid placement - overlap"); return; }
      cells.push(cellIdx);
    }

    const newBoard = [...myBoard];
    cells.forEach((c) => (newBoard[c] = 1));
    setMyBoard(newBoard);
    setPlacedShips([...placedShips, { ...selectedShip, cells }]);
    setSelectedShip(null);
    log(`✓ ${selectedShip.name} placed`);

    if (placedShips.length + 1 === SHIPS.length) {
      log("All ships placed! Ready to commit.");
    }
  };

  const buildEnemyBoard = () => {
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
        const cells = [];
        for (let i = 0; i < ship.size; i++) {
          const idx = isHorizontal ? row * 10 + col + i : (row + i) * 10 + col;
          if (board[idx] === 1) { canPlace = false; break; }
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

  const handleCommitBoard = async () => {
    setLoading(true);
    try {
      log("// Generating salt...");
      const randomSalt = BigInt(Math.floor(Math.random() * Number.MAX_SAFE_INTEGER));
      setSalt(randomSalt);

      log("// Hashing your board...");
      const boardCommitment = await hashBoard(myBoard, randomSalt);
      const commitmentHex = boardCommitment.toString(16);
      setCommitment(commitmentHex);

      const generatedEnemyBoard = buildEnemyBoard();
      setEnemyBoard(generatedEnemyBoard);

      if (wallet.wallet && wallet.address) {
        log("// Hashing enemy (simulated) board...");
        const enemyBoardCommitment = await hashBoard(generatedEnemyBoard, enemySalt);
        const enemyCommitmentHex = enemyBoardCommitment.toString(16);

        log("// Submitting both commitments to contract...");
        const id = await submitCommitment(
          wallet.wallet,
          wallet.config,
          wallet.address,
          wallet.address,
          commitmentHex,
          enemyCommitmentHex
        );
        setGameId(id);
        log(`✓ Game created on-chain: ${id}`);
      } else {
        log("// Demo mode - no wallet, skipping contract call");
        setGameId("demo_" + Date.now());
      }

      setPhase("battle");
      log("✓ Game started!");
    } catch (error) {
      log(`✗ Error: ${error instanceof Error ? error.message : "Unknown error"}`);
    } finally {
      setLoading(false);
    }
  };

  const handleAttack = async (index) => {
    if (!myTurn || enemyHits[index] !== null || phase !== "battle") return;
    if (!wallet.wallet) return;

    setMyTurn(false);
    setLoading(true);

    try {
      const coord = `${COLS[index % 10]}${Math.floor(index / 10) + 1}`;
      log(`>> Attack: ${coord}`);

      const isHit = enemyBoard[index] === 1;
      const newHits = [...enemyHits];
      newHits[index] = isHit ? "hit" : "miss";
      setEnemyHits(newHits);

      log("// Generating ZK proof...");
      const proof = await generateHitMissProof({
        board: enemyBoard,
        salt,
        commitment: BigInt("0x" + commitment),
        coordinate: index,
        result: isHit ? 1 : 0,
      });

      log("// Verifying proof on-chain...");
      await verifyResponse(
        wallet.wallet,
        wallet.config,
        wallet.address,
        index,
        isHit ? 1 : 0,
        proof.proof
      );

      if (isHit) {
        setStats((s) => ({ ...s, hits: s.hits + 1 }));
        log(`💥 HIT at ${coord}`);
      } else {
        setStats((s) => ({ ...s, misses: s.misses + 1 }));
        log(`◦ MISS at ${coord}`);
      }

      setStats((s) => ({ ...s, turns: s.turns + 1 }));

      const totalHits = newHits.filter((h) => h === "hit").length;
      if (totalHits === 15) {
        setPhase("over");
        log("✓ VICTORY!");
      }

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

  const renderBoard = (board, hits, isEnemy) => {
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
          {wallet.loading ? "⏳ CONNECTING..." : wallet.address ? `✓ ${wallet.address.slice(0, 10)}...` : wallet.isWalletAvailable ? "🔗 CONNECT WALLET" : "⚠️ NO WALLET DETECTED"}
        </button>
        {wallet.error && <p className="error">{wallet.error}</p>}
        {!wallet.isWalletAvailable && !wallet.address && (
          <p className="error" style={{ marginTop: "8px", fontSize: "10px" }}>
            Please install Freighter or another Stellar wallet extension
          </p>
        )}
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
                <button className="btn-secondary" onClick={() => setOrientation(orientation === "H" ? "V" : "H")}>
                  ⟳ {orientation === "H" ? "HORIZONTAL" : "VERTICAL"}
                </button>
              </div>

              <div className="panel">
                <h3>ZK Commitment</h3>
                <p className="info-text">
                  Your board will be hashed using Poseidon2 (ZK-friendly). The hash is stored on-chain. Your ship positions stay private.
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
                  <div className="stat"><div className="stat-value">{stats.hits}</div><div className="stat-label">Hits</div></div>
                  <div className="stat"><div className="stat-value">{stats.misses}</div><div className="stat-label">Misses</div></div>
                  <div className="stat"><div className="stat-value">{stats.sunk}</div><div className="stat-label">Sunk</div></div>
                  <div className="stat"><div className="stat-value">{stats.turns}</div><div className="stat-label">Turns</div></div>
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
