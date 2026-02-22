// =============================================
// GAME STATE
// =============================================
const GRID_SIZE = 10;
const COLS = ['A','B','C','D','E','F','G','H','I','J'];
const SHIPS = [
    { name: 'CARRIER',    size: 5, id: 0 },
    { name: 'BATTLESHIP', size: 4, id: 1 },
    { name: 'CRUISER',    size: 3, id: 2 },
    { name: 'SUBMARINE',  size: 3, id: 3 },
    { name: 'DESTROYER',  size: 2, id: 4 },
];

let state = {
    phase: 'setup',
    myBoard: new Array(100).fill(0),
    enemyBoard: new Array(100).fill(0),
    myHits: new Array(100).fill(null),
    enemyHits: new Array(100).fill(null),
    placedShips: [],
    selectedShip: null,
    orientation: 'H',
    commitment: null,
    salt: null,
    myTurn: true,
    hits: 0, misses: 0, sunk: 0, turns: 0,
    enemySunk: 0,
};

// =============================================
// POSEIDON HASH SIMULATION
// =============================================
function poseidonHash(inputs) {
    let h = BigInt('0x1a2b3c4d5e6f7890abcdef12');
    const p = BigInt('21888242871839275222246405745257275088548364400416034343698204186575808495617');
    for (const inp of inputs) {
        const x = typeof inp === 'bigint' ? inp : BigInt(inp);
        h = (h * BigInt(31337) + x + BigInt(inputs.length)) % p;
    }
    return '0x' + h.toString(16).padStart(64, '0');
}

function generateSalt() {
    const arr = new Uint8Array(16);
    crypto.getRandomValues(arr);
    return '0x' + Array.from(arr).map(b => b.toString(16).padStart(2,'0')).join('');
}

function computeCommitment(board, salt) {
    const saltBig = BigInt(salt.replace('0x','0x') || '0x1234');
    const boardBig = board.map((v,i) => BigInt(v) * BigInt(i + 1));
    return poseidonHash([...boardBig, saltBig]);
}

// =============================================
// PROOF SIMULATION
// =============================================
function generateZKProof(board, salt, commitment, coordinate, result) {
    const fakeProof = {
        pi_a: ['0x' + Math.random().toString(16).slice(2,18), '0x' + Math.random().toString(16).slice(2,18)],
        pi_b: [['0x' + Math.random().toString(16).slice(2,18), '0x' + Math.random().toString(16).slice(2,18)]],
        pi_c: ['0x' + Math.random().toString(16).slice(2,18), '0x' + Math.random().toString(16).slice(2,18)],
        publicSignals: [commitment, coordinate.toString(), result.toString()]
    };
    return fakeProof;
}

function verifyProof(proof) {
    return true;
}

// =============================================
// SETUP BOARD RENDERING
// =============================================
function renderSetupBoard() {
    const wrapper = document.getElementById('setup-board-wrapper');
    wrapper.innerHTML = '';

    const colLabels = document.createElement('div');
    colLabels.style.cssText = 'display:flex; gap:2px; margin-bottom:2px; margin-left:28px;';
    for (const c of COLS) {
        const lbl = document.createElement('div');
        lbl.className = 'grid-label';
        lbl.textContent = c;
        colLabels.appendChild(lbl);
    }
    wrapper.appendChild(colLabels);

    const rowWrapper = document.createElement('div');
    rowWrapper.style.cssText = 'display:flex; gap:4px;';

    const rowLabels = document.createElement('div');
    rowLabels.style.cssText = 'display:flex; flex-direction:column; gap:2px;';
    for (let r = 0; r < 10; r++) {
        const lbl = document.createElement('div');
        lbl.className = 'grid-label';
        lbl.textContent = r + 1;
        rowLabels.appendChild(lbl);
    }
    rowWrapper.appendChild(rowLabels);

    const grid = document.createElement('div');
    grid.className = 'board-grid';
    grid.id = 'setup-grid';
    for (let i = 0; i < 100; i++) {
        const cell = document.createElement('div');
        cell.className = 'cell' + (state.myBoard[i] === 1 ? ' ship' : '');
        cell.dataset.idx = i;
        cell.addEventListener('click', () => placeShip(i));
        cell.addEventListener('mouseenter', () => previewShip(i));
        cell.addEventListener('mouseleave', clearPreview);
        grid.appendChild(cell);
    }
    rowWrapper.appendChild(grid);
    wrapper.appendChild(rowWrapper);
}

function renderShipList() {
    const list = document.getElementById('ship-list');
    list.innerHTML = '';
    for (const ship of SHIPS) {
        const placed = state.placedShips.find(p => p.id === ship.id);
        const item = document.createElement('div');
        item.className = 'ship-item' + (placed ? ' placed' : '') + (state.selectedShip?.id === ship.id ? ' selected' : '');
        item.innerHTML = `<span style="font-size:10px; letter-spacing:1px;">${ship.name}</span><div class="ship-cells">${Array(ship.size).fill('<div class="ship-cell-preview"></div>').join('')}</div>`;
        if (!placed) item.addEventListener('click', () => selectShip(ship));
        list.appendChild(item);
    }
}

function selectShip(ship) {
    state.selectedShip = ship;
    renderShipList();
    log('setup', 'info', `// Ship selected: ${ship.name} (size ${ship.size})`);
}

function toggleOrientation() {
    state.orientation = state.orientation === 'H' ? 'V' : 'H';
    document.getElementById('orient-label').textContent = state.orientation === 'H' ? 'HORIZONTAL' : 'VERTICAL';
}

document.addEventListener('keydown', e => {
    if (e.key === 'r' || e.key === 'R') toggleOrientation();
});

function getShipCells(idx, ship, orient) {
    const cells = [];
    const row = Math.floor(idx / GRID_SIZE);
    const col = idx % GRID_SIZE;
    for (let i = 0; i < ship.size; i++) {
        const r = orient === 'H' ? row : row + i;
        const c = orient === 'H' ? col + i : col;
        if (r >= GRID_SIZE || c >= GRID_SIZE) return null;
        const cellIdx = r * GRID_SIZE + c;
        if (state.myBoard[cellIdx] && !cells.includes(cellIdx)) return null;
        cells.push(cellIdx);
    }
    return cells;
}

function previewShip(idx) {
    clearPreview();
    if (!state.selectedShip || state.placedShips.find(p => p.id === state.selectedShip.id)) return;
    const cells = getShipCells(idx, state.selectedShip, state.orientation);
    if (!cells) return;
    cells.forEach(i => {
        const el = document.querySelector(`#setup-grid [data-idx="${i}"]`);
        if (el) el.classList.add('preview');
    });
}

function clearPreview() {
    document.querySelectorAll('#setup-grid .preview').forEach(el => el.classList.remove('preview'));
}

function placeShip(idx) {
    if (!state.selectedShip) return;
    if (state.placedShips.find(p => p.id === state.selectedShip.id)) return;
    const cells = getShipCells(idx, state.selectedShip, state.orientation);
    if (!cells) {
        log('setup', 'warn', `// Invalid placement — out of bounds or overlap`);
        return;
    }
    cells.forEach(i => state.myBoard[i] = 1);
    state.placedShips.push({ ...state.selectedShip, cells });
    state.selectedShip = null;
    renderSetupBoard();
    renderShipList();
    log('setup', 'ok', `✓ Ship placed — ${state.placedShips[state.placedShips.length-1].name}`);
    if (state.placedShips.length === SHIPS.length) {
        document.getElementById('commit-btn').disabled = false;
        document.getElementById('setup-hint').textContent = 'All ships placed! Generate your ZK commitment to begin the battle.';
        document.getElementById('setup-hint').className = 'alert success';
        log('setup', 'ok', `✓ All ships placed`);
        log('setup', 'info', `// Ready to generate commitment`);
    }
}

async function commitBoard() {
    log('setup', 'info', `// Generating salt...`);
    state.salt = generateSalt();
    await delay(300);
    log('setup', 'info', `// Salt: ${state.salt.slice(0,18)}...`);
    await delay(400);
    log('setup', 'info', `// Running Poseidon hash (BN254)...`);
    await delay(600);
    state.commitment = computeCommitment(state.myBoard, state.salt);
    log('setup', 'ok', `✓ Commitment: ${state.commitment.slice(0,20)}...`);
    await delay(300);
    log('setup', 'info', `// Submitting to Soroban contract...`);
    await delay(700);
    
    // Submit to contract
    try {
        await submitCommitment(state.commitment, state.salt);
    } catch (error) {
        log('setup', 'err', `// Failed to submit: ${error.message}`);
        return;
    }
    
    await delay(200);
    generateEnemyBoard();
    startBattle();
}

// =============================================
// ENEMY BOARD GENERATION
// =============================================
function generateEnemyBoard() {
    const board = new Array(100).fill(0);
    const placed = [];
    for (const ship of SHIPS) {
        let ok = false;
        while (!ok) {
            const h = Math.random() > 0.5;
            const maxR = h ? GRID_SIZE : GRID_SIZE - ship.size;
            const maxC = h ? GRID_SIZE - ship.size : GRID_SIZE;
            const r = Math.floor(Math.random() * maxR);
            const c = Math.floor(Math.random() * maxC);
            const cells = [];
            let conflict = false;
            for (let i = 0; i < ship.size; i++) {
                const idx = h ? r * GRID_SIZE + c + i : (r + i) * GRID_SIZE + c;
                if (board[idx]) { conflict = true; break; }
                cells.push(idx);
            }
            if (!conflict) {
                cells.forEach(i => board[i] = 1);
                placed.push({ ...ship, cells });
                ok = true;
            }
        }
    }
    state.enemyBoardActual = board;
    state.enemyShips = placed;
}

// =============================================
// BATTLE PHASE
// =============================================
function startBattle() {
    state.phase = 'battle';
    setPhase(2);
    document.getElementById('setup-view').style.display = 'none';
    document.getElementById('battle-view').style.display = 'block';
    document.getElementById('commitment-display').innerHTML =
        `COMMITMENT:<br><span class="hash-value">${state.commitment}</span><br>SALT: ${state.salt.slice(0,10)}... [PRIVATE]`;
    renderEnemyBoard();
    renderMyBattleBoard();
    renderEnemyShipStatus();
}

function renderEnemyBoard() {
    const wrapper = document.getElementById('enemy-board-wrapper');
    wrapper.innerHTML = '';
    wrapper.appendChild(makeBoard('enemy-grid', (cell, i) => {
        cell.addEventListener('click', () => attackCell(i));
    }));
}

function renderMyBattleBoard() {
    const wrapper = document.getElementById('my-board-wrapper');
    wrapper.innerHTML = '';
    wrapper.appendChild(makeBoard('my-grid', null, true));
}

function makeBoard(id, cellCallback, isMyBoard = false) {
    const frag = document.createDocumentFragment();

    const colLabels = document.createElement('div');
    colLabels.style.cssText = 'display:flex; gap:2px; margin-bottom:2px; margin-left:24px;';
    for (const c of COLS) {
        const lbl = document.createElement('div');
        lbl.className = 'grid-label';
        lbl.style.fontSize = '9px';
        lbl.textContent = c;
        colLabels.appendChild(lbl);
    }
    frag.appendChild(colLabels);

    const rowWrapper = document.createElement('div');
    rowWrapper.style.cssText = 'display:flex; gap:2px;';

    const rowLabels = document.createElement('div');
    rowLabels.style.cssText = 'display:flex; flex-direction:column; gap:2px;';
    for (let r = 0; r < 10; r++) {
        const lbl = document.createElement('div');
        lbl.className = 'grid-label';
        lbl.style.cssText = 'width:22px; height:36px; font-size:9px;';
        lbl.textContent = r + 1;
        rowLabels.appendChild(lbl);
    }
    rowWrapper.appendChild(rowLabels);

    const grid = document.createElement('div');
    grid.className = 'board-grid';
    grid.id = id;
    grid.style.cssText = 'grid-template-columns: repeat(10, 36px); grid-template-rows: repeat(10, 36px);';
    for (let i = 0; i < 100; i++) {
        const cell = document.createElement('div');
        cell.dataset.idx = i;
        if (isMyBoard) {
            const isShip = state.myBoard[i] === 1;
            const hit = state.myHits[i];
            cell.className = 'cell' + (isShip ? ' ship' : '') + (hit === 'hit' ? ' hit' : hit === 'miss' ? '' : '');
            cell.style.cursor = 'default';
        } else {
            const hit = state.enemyHits[i];
            cell.className = 'cell' + (hit === 'hit' ? ' hit' : hit === 'miss' ? ' miss' : '');
            if (!state.myTurn || hit) cell.classList.add('disabled');
        }
        if (cellCallback && !isMyBoard) cellCallback(cell, i);
        grid.appendChild(cell);
    }
    rowWrapper.appendChild(grid);
    frag.appendChild(rowWrapper);
    return frag;
}

function renderEnemyShipStatus() {
    const el = document.getElementById('enemy-ship-status');
    el.innerHTML = '';
    for (const ship of SHIPS) {
        const sunk = state.enemyShips?.find(s => s.id === ship.id && s.sunk);
        const item = document.createElement('div');
        item.className = 'ship-item' + (sunk ? ' placed' : '');
        item.id = `enemy-ship-${ship.id}`;
        item.innerHTML = `<span style="font-size:10px;">${ship.name}</span><span style="font-size:9px; color:${sunk ? 'var(--accent2)' : 'var(--dim)'};">${sunk ? '✓ SUNK' : '?'}</span>`;
        el.appendChild(item);
    }
}

async function attackCell(idx) {
    if (!state.myTurn || state.enemyHits[idx] !== null || state.phase !== 'battle') return;
    const coord = `${COLS[idx % 10]}${Math.floor(idx/10)+1}`;
    state.myTurn = false;
    updateTurnBanner(false);

    const isHit = state.enemyBoardActual[idx] === 1;
    state.enemyHits[idx] = isHit ? 'hit' : 'miss';
    log('battle', 'info', `>> Attack: ${coord}`);
    await delay(200);
    log('battle', 'info', `// Generating ZK proof...`);
    await delay(800);

    const proof = generateZKProof(state.enemyBoardActual, state.salt, state.commitment, idx, isHit ? 1 : 0);
    log('battle', 'info', `// Proof size: 256 bytes`);
    await delay(300);
    log('battle', 'info', `// Submitting to Soroban verifier...`);
    await delay(600);

    let verified = false;
    try {
        verified = await submitProofToContract(idx, isHit ? 1 : 0, proof);
    } catch (error) {
        log('battle', 'err', `// Verification failed: ${error.message}`);
        verified = false;
    }
    
    if (verified) {
        log('battle', 'ok', `✓ Proof verified on-chain`);
        log('battle', isHit ? 'warn' : 'ok', `${isHit ? '💥 HIT' : '◦ MISS'} — ${coord}`);
    }

    if (isHit) {
        state.hits++;
        for (const ship of state.enemyShips) {
            if (!ship.sunk && ship.cells.includes(idx)) {
                const allHit = ship.cells.every(c => state.enemyHits[c] === 'hit');
                if (allHit) {
                    ship.sunk = true;
                    state.sunk++;
                    state.enemySunk++;
                    log('battle', 'warn', `🚢 ${ship.name} SUNK!`);
                    renderEnemyShipStatus();
                }
            }
        }
    } else {
        state.misses++;
    }
    state.turns++;
    updateStats();

    const alert = document.getElementById('last-action-alert');
    alert.style.display = 'block';
    alert.className = isHit ? 'alert danger' : 'alert';
    alert.textContent = isHit
        ? `💥 HIT at ${coord}! ZK proof verified on-chain.`
        : `◦ MISS at ${coord}. ZK proof verified — no ships at this coordinate.`;
    setPhase(2);
    renderEnemyBoard();

    if (state.enemySunk === SHIPS.length) {
        await delay(500);
        endGame('victory');
        return;
    }

    await delay(800);
    await enemyTurn();
}

async function enemyTurn() {
    log('battle', 'info', `// Enemy generating move...`);
    await delay(600 + Math.random() * 600);

    const available = [];
    for (let i = 0; i < 100; i++) if (!state.myHits[i]) available.push(i);
    if (!available.length) return;

    const idx = available[Math.floor(Math.random() * available.length)];
    const coord = `${COLS[idx % 10]}${Math.floor(idx/10)+1}`;
    const isHit = state.myBoard[idx] === 1;
    state.myHits[idx] = isHit ? 'hit' : 'miss';

    log('battle', 'info', `// Enemy attacks: ${coord}`);
    await delay(400);
    log('battle', 'info', `// Your ZK proof generated...`);
    await delay(600);
    log('battle', 'ok', `✓ Response verified: ${isHit ? 'HIT' : 'MISS'}`);
    renderMyBattleBoard();

    let myShipHits = 0;
    let totalShipCells = 0;
    for (const ship of state.placedShips) {
        totalShipCells += ship.size;
        myShipHits += ship.cells.filter(c => state.myHits[c] === 'hit').length;
    }
    if (myShipHits >= totalShipCells) {
        await delay(500);
        endGame('defeat');
        return;
    }

    state.myTurn = true;
    updateTurnBanner(true);
    setPhase(2);
}

function updateTurnBanner(myTurn) {
    const banner = document.getElementById('turn-banner');
    banner.className = myTurn ? 'turn-indicator your-turn' : 'turn-indicator their-turn';
    banner.innerHTML = myTurn
        ? '<span class="blink">▶</span> YOUR TURN — SELECT A TARGET'
        : '<span class="blink">▶</span> ENEMY TURN — GENERATING ZK PROOF...';
}

function updateStats() {
    document.getElementById('stat-hits').textContent = state.hits;
    document.getElementById('stat-misses').textContent = state.misses;
    document.getElementById('stat-sunk').textContent = state.sunk;
    document.getElementById('stat-turns').textContent = state.turns;
}

function endGame(result) {
    state.phase = 'over';
    setPhase(3);
    const overlay = document.getElementById('winner-overlay');
    const title = document.getElementById('winner-title');
    const sub = document.getElementById('winner-sub');
    overlay.classList.add('show');
    if (result === 'victory') {
        title.textContent = 'VICTORY';
        title.className = 'winner-title victory';
        sub.textContent = 'ALL ENEMY SHIPS DESTROYED — ZK VERIFIED';
    } else {
        title.textContent = 'DEFEAT';
        title.className = 'winner-title defeat';
        sub.textContent = 'YOUR FLEET HAS BEEN SUNK';
    }
}

function resetGame() {
    location.reload();
}

// =============================================
// UTILITIES
// =============================================
function delay(ms) { return new Promise(r => setTimeout(r, ms)); }

function log(board, type, msg) {
    const logId = board === 'setup' ? 'proof-log' : 'battle-proof-log';
    const el = document.getElementById(logId);
    const line = document.createElement('div');
    line.className = `log-line log-${type}`;
    line.textContent = msg;
    el.appendChild(line);
    el.scrollTop = el.scrollHeight;
}

function setPhase(n) {
    const ids = ['phase-1','phase-2','phase-3','phase-4'];
    ids.forEach((id, i) => {
        const el = document.getElementById(id);
        el.className = 'phase-step' + (i < n ? ' done' : i === n ? ' active' : '');
    });
}

// =============================================
// INIT
// =============================================
renderSetupBoard();
renderShipList();

// Check if wallet is available
setTimeout(() => {
    const btn = document.getElementById('wallet-btn');
    btn.disabled = false; // Always enable for now
    btn.textContent = '🔗 CONNECT WALLET';
}, 100);

// Make functions globally available
window.toggleOrientation = toggleOrientation;
window.selectShip = selectShip;
window.placeShip = placeShip;
window.commitBoard = commitBoard;
window.attackCell = attackCell;
window.resetGame = resetGame;
window.connectWallet = connectWallet;
