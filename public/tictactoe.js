// Game state
let gameState = {
    board: ['', '', '', '', '', '', '', '', ''],
    currentPlayer: 'X',
    gameOver: false,
    winner: null,
    scores: { X: 0, O: 0, ties: 0 }
};

// Multiplayer state
let socket = null;
let roomId = null;
let playerSymbol = null;
let gameMode = 'single';
let username = '';
let isYourTurn = false;

// Audio context for sound effects
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

// Boing sound effect
function playBoingSound() {
    try {
        const oscillator = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        
        // Create a boing effect with frequency modulation
        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(150, audioCtx.currentTime);
        oscillator.frequency.exponentialRampToValueAtTime(600, audioCtx.currentTime + 0.1);
        oscillator.frequency.exponentialRampToValueAtTime(150, audioCtx.currentTime + 0.3);
        
        // Volume envelope
        gainNode.gain.setValueAtTime(0.3, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
        
        oscillator.start(audioCtx.currentTime);
        oscillator.stop(audioCtx.currentTime + 0.3);
    } catch (e) {
        console.log('Audio play failed:', e);
    }
}

// Animation functions
function triggerConfetti() {
    if (typeof confetti !== 'undefined') {
        confetti({
            particleCount: 150,
            spread: 70,
            origin: { y: 0.6 },
            colors: ['#667eea', '#764ba2', '#4CAF50', '#FFC107', '#FF6B6B']
        });
        
        // Second burst after a short delay
        setTimeout(() => {
            confetti({
                particleCount: 100,
                spread: 80,
                origin: { y: 0.7 },
                colors: ['#667eea', '#764ba2', '#4CAF50', '#FFC107', '#FF6B6B']
            });
        }, 250);
    }
}

function triggerSadRain() {
    const container = document.getElementById('animationContainer');
    if (!container) return;
    
    const sadEmojis = ['😢', '😭', '😞', '😔', '😟', '💔', '😿'];
    
    for (let i = 0; i < 30; i++) {
        setTimeout(() => {
            const emoji = document.createElement('div');
            emoji.className = 'sad-face';
            emoji.textContent = sadEmojis[Math.floor(Math.random() * sadEmojis.length)];
            emoji.style.left = Math.random() * 100 + '%';
            emoji.style.animationDuration = (Math.random() * 1 + 1.5) + 's';
            emoji.style.fontSize = (Math.random() * 1 + 1.5) + 'rem';
            container.appendChild(emoji);
            
            setTimeout(() => emoji.remove(), 3000);
        }, i * 100);
    }
}

// DOM elements
const board = document.getElementById('board');
const cells = document.querySelectorAll('.cell');
const gameStatus = document.getElementById('gameStatus');
const newGameBtn = document.getElementById('newGameBtn');
const scoreX = document.getElementById('scoreX');
const scoreO = document.getElementById('scoreO');
const scoreTies = document.getElementById('scoreTies');
const usernameSpan = document.getElementById('username');

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    checkAuth();
    initializeBoard();
});

// Check authentication
async function checkAuth() {
    try {
        const response = await fetch('/api/user', {
            credentials: 'include' // Include credentials for session
        });
        const data = await response.json();
        console.log('Auth check:', data);
        if (!data.loggedIn) {
            window.location.href = '/';
            return;
        }
        
        username = data.username;
        usernameSpan.textContent = username;
    } catch (error) {
        console.error('Auth check failed:', error);
        window.location.href = '/';
    }
}

// Logout function
function logout() {
    fetch('/api/logout', {
        method: 'POST',
        credentials: 'include' // Include credentials for session
    }).then(() => {
        window.location.href = '/';
    });
}

// Back to menu
function backToMenu() {
    leaveRoom();
    window.location.href = '/menu';
}

// Initialize board
function initializeBoard() {
    cells.forEach((cell, index) => {
        cell.addEventListener('click', () => handleCellClick(index));
    });
}

// Select game mode
function selectMode(mode) {
    gameMode = mode;
    
    // Update UI
    document.getElementById('singlePlayerBtn').classList.toggle('active', mode === 'single');
    document.getElementById('multiPlayerBtn').classList.toggle('active', mode === 'multiplayer');
    
    const roomControls = document.getElementById('roomControls');
    const connectionStatus = document.getElementById('connectionStatus');
    const playersInfo = document.getElementById('playersInfo');
    const turnIndicator = document.getElementById('turnIndicator');
    
    if (mode === 'multiplayer') {
        roomControls.style.display = 'flex';
        connectionStatus.style.display = 'block';
        playersInfo.style.display = 'flex';
        updateConnectionStatus('Enter a room ID to join', 'connecting');
        gameStatus.textContent = 'Enter a room ID and click Join Room';
    } else {
        // Single player mode
        roomControls.style.display = 'none';
        connectionStatus.style.display = 'none';
        playersInfo.style.display = 'none';
        turnIndicator.style.display = 'none';
        document.getElementById('leaveRoomBtn').style.display = 'none';
        
        // Disconnect socket if connected
        if (socket) {
            socket.disconnect();
            socket = null;
        }
        
        resetGame();
        gameStatus.textContent = 'Single Player vs Computer - Click New Game to start';
        newGameBtn.disabled = false;
    }
}

// Update connection status
function updateConnectionStatus(message, type) {
    const statusEl = document.getElementById('connectionStatus');
    statusEl.textContent = message;
    statusEl.className = 'connection-status ' + type;
}

// Join room
function joinRoom() {
    const input = document.getElementById('roomInput');
    roomId = input.value.trim() || 'room_' + Math.random().toString(36).substr(2, 9);
    input.value = roomId;
    
    document.getElementById('joinBtn').disabled = true;
    updateConnectionStatus('Connecting...', 'connecting');
    
    // Initialize socket
    socket = io();
    console.log(`[Socket] Initializing connection to server for room: ${roomId}`);
    
    socket.on('connect', () => {
        console.log(`[Socket] Connected to server - Socket ID: ${socket.id}`);
        console.log(`[Socket] Emitting joinRoom event - Room: ${roomId}, Username: ${username}`);
        socket.emit('joinRoom', { roomId, username, mode: 'multiplayer' });
    });
    
    socket.on('connect_error', (error) => {
        console.error('[Socket] Connection error:', error.message);
        updateConnectionStatus('Connection failed - Please try again', 'error');
    });
    
    socket.on('connect_timeout', () => {
        console.error('[Socket] Connection timeout');
        updateConnectionStatus('Connection timeout - Please try again', 'error');
    });
    
    socket.on('reconnect', (attemptNumber) => {
        console.log(`[Socket] Reconnected after ${attemptNumber} attempts`);
    });
    
    socket.on('reconnect_attempt', (attemptNumber) => {
        console.log(`[Socket] Reconnection attempt ${attemptNumber}`);
    });
    
    socket.on('reconnect_error', (error) => {
        console.error('[Socket] Reconnection error:', error.message);
    });
    
    socket.on('joinedRoom', (data) => {
        console.log('[Socket] Joined room event received:', data);
        playerSymbol = data.playerSymbol;
        console.log(`[Socket] Assigned symbol: ${playerSymbol}, Players in room:`, data.players);
        updateConnectionStatus(`Connected! You are Player ${playerSymbol}`, 'connected');
        document.getElementById('yourInfo').textContent = `You: ${username} (${playerSymbol})`;
        document.getElementById('leaveRoomBtn').style.display = 'inline-block';
        
        if (data.players.length === 1) {
            console.log('[Socket] Waiting for opponent to join...');
            updateConnectionStatus('Waiting for opponent...', 'waiting');
            gameStatus.textContent = 'Waiting for another player to join...';
        }
        
        newGameBtn.disabled = true;
    });
    
    socket.on('playerJoined', (data) => {
        console.log('[Socket] Player joined event received:', data);
        const opponentName = data.players.find(p => p !== username);
        console.log(`[Socket] Opponent joined: ${opponentName}`);
        document.getElementById('opponentInfo').textContent = `Opponent: ${opponentName}`;
        document.getElementById('opponentInfo').className = 'player-info opponent';
    });
    
    socket.on('gameStart', (data) => {
        console.log('[Socket] Game start event received:', data);
        updateConnectionStatus('Game started!', 'connected');
        resetGame();
        isYourTurn = playerSymbol === 'X';
        console.log(`[Socket] Game started - Your turn: ${isYourTurn}`);
        updateTurnIndicator();
        gameStatus.textContent = 'Game in progress';
        newGameBtn.disabled = false;
        
        // Update player info
        const players = data.players;
        const opponent = players.find(p => p.username !== username);
        if (opponent) {
            console.log(`[Socket] Opponent info: ${opponent.username} (${opponent.symbol})`);
            document.getElementById('opponentInfo').textContent = `Opponent: ${opponent.username} (${opponent.symbol})`;
            document.getElementById('opponentInfo').className = 'player-info opponent';
        }
    });
    
    socket.on('moveMade', (data) => {
        console.log(`[Socket] Move made event received - Position: ${data.move?.index}, Symbol: ${data.move?.symbol}`);
        gameState.board = data.board;
        gameState.currentPlayer = data.currentPlayer;
        updateBoard();
        
        isYourTurn = gameState.currentPlayer === playerSymbol;
        console.log(`[Socket] Turn updated - Is your turn: ${isYourTurn}`);
        updateTurnIndicator();
    });
    
    socket.on('gameOver', (data) => {
        console.log('[Socket] Game over event received:', data);
        gameState.board = data.board;
        gameState.gameOver = true;
        gameState.winner = data.winner;
        updateBoard();
        
        if (data.winner === 'tie') {
            console.log('[Socket] Game ended in a tie');
            gameStatus.textContent = "It's a tie!";
            gameStatus.className = 'game-status status-tie';
            gameState.scores.ties++;
        } else {
            console.log(`[Socket] Winner: ${data.winner}`);
            const winnerSymbol = data.winner;
            gameStatus.innerHTML = `Player <span class="winner">${winnerSymbol}</span> wins!`;
            gameStatus.className = 'game-status status-winner';
            gameState.scores[winnerSymbol]++;
            
            // Highlight winning cells
            if (data.winningCombo) {
                console.log(`[Socket] Winning combination:`, data.winningCombo);
                data.winningCombo.forEach(index => {
                    cells[index].classList.add('winning-line');
                });
            }
            
            // Trigger animations based on win/loss
            if (data.winner === playerSymbol) {
                triggerConfetti();
            } else {
                triggerSadRain();
            }
        }
        
        updateScores();
        isYourTurn = false;
        updateTurnIndicator();
    });
    
    socket.on('gameRestart', (data) => {
        console.log('[Socket] Game restart event received');
        resetGame();
        isYourTurn = playerSymbol === 'X';
        updateTurnIndicator();
        gameStatus.textContent = 'Game restarted';
        gameStatus.className = 'game-status';
    });
    
    socket.on('playerLeft', (data) => {
        console.log('[Socket] Player left event received:', data);
        updateConnectionStatus(data.message, 'error');
        document.getElementById('opponentInfo').textContent = 'Waiting for opponent...';
        document.getElementById('opponentInfo').className = 'player-info waiting';
        gameStatus.textContent = 'Opponent left the game';
        gameState.gameOver = true;
    });
    
    socket.on('roomFull', (data) => {
        console.log('[Socket] Room full event received:', data);
        updateConnectionStatus(data.message, 'error');
        document.getElementById('joinBtn').disabled = false;
    });
    
    socket.on('invalidMove', (data) => {
        console.warn('[Socket] Invalid move received:', data.message);
    });
    
    socket.on('error', (error) => {
        console.error('[Socket] Error event received:', error);
        updateConnectionStatus('An error occurred - Please try again', 'error');
    });
    
    socket.on('disconnect', (reason) => {
        console.log(`[Socket] Disconnected from server. Reason: ${reason}`);
        updateConnectionStatus('Disconnected from server', 'error');
    });
}

// Leave room
function leaveRoom() {
    if (socket && roomId) {
        socket.emit('leaveRoom', { roomId });
        socket.disconnect();
        socket = null;
    }
    
    roomId = null;
    playerSymbol = null;
    isYourTurn = false;
    
    document.getElementById('roomControls').style.display = 'none';
    document.getElementById('connectionStatus').style.display = 'none';
    document.getElementById('playersInfo').style.display = 'none';
    document.getElementById('turnIndicator').style.display = 'none';
    document.getElementById('leaveRoomBtn').style.display = 'none';
    document.getElementById('joinBtn').disabled = false;
    
    // Reset to single player mode UI
    document.getElementById('singlePlayerBtn').classList.add('active');
    document.getElementById('multiPlayerBtn').classList.remove('active');
    gameMode = 'single';
    
    resetGame();
    gameStatus.textContent = 'Select game mode to start';
    newGameBtn.disabled = false;
}

// Update turn indicator
function updateTurnIndicator() {
    const indicator = document.getElementById('turnIndicator');
    
    if (!roomId) {
        indicator.style.display = 'none';
        cells.forEach(cell => {
            cell.classList.remove('multiplayer', 'your-turn');
        });
        return;
    }
    
    indicator.style.display = 'block';
    
    if (gameState.gameOver) {
        indicator.textContent = 'Game Over';
        indicator.className = 'turn-indicator';
        cells.forEach(cell => {
            cell.classList.remove('multiplayer', 'your-turn');
        });
        return;
    }
    
    if (isYourTurn) {
        indicator.textContent = 'Your Turn!';
        indicator.className = 'turn-indicator your-turn';
    } else {
        indicator.textContent = "Opponent's Turn";
        indicator.className = 'turn-indicator opponent-turn';
    }
    
    // Update cell cursor styles
    cells.forEach(cell => {
        cell.classList.add('multiplayer');
        if (isYourTurn && !cell.textContent && !gameState.gameOver) {
            cell.classList.add('your-turn');
        } else {
            cell.classList.remove('your-turn');
        }
    });
}

// Handle cell click
function handleCellClick(index) {
    if (gameState.gameOver || gameState.board[index] !== '') {
        return;
    }
    
    if (gameMode === 'multiplayer') {
        // Multiplayer mode
        if (!socket || !roomId) {
            gameStatus.textContent = 'Please join a room first';
            return;
        }
        
        if (!isYourTurn) {
            gameStatus.textContent = "Wait for your turn!";
            return;
        }
        
        socket.emit('makeMove', { roomId, index, symbol: playerSymbol });
    } else {
        // Single player mode
        if (gameState.currentPlayer !== 'X') {
            return; // Not player's turn
        }
        
        makeMove(index, 'X');
        
        if (!gameState.gameOver) {
            setTimeout(computerMove, 500);
        }
    }
}

// Make a move
function makeMove(index, player) {
    gameState.board[index] = player;
    updateBoard();
    
    // Play boing sound on every move
    playBoingSound();
    
    // Check for winner
    if (checkWinner(player)) {
        gameState.gameOver = true;
        gameState.winner = player;
        gameState.scores[player]++;
        updateScores();
        
        gameStatus.innerHTML = `Player <span class="winner">${player}</span> wins!`;
        gameStatus.className = 'game-status status-winner';
        
        // Enable new game button for single player
        if (gameMode === 'single') {
            newGameBtn.disabled = false;
        }
        
        // Trigger confetti for X (player) win, sad rain for O (computer) win
        if (player === 'X') {
            triggerConfetti();
        } else {
            triggerSadRain();
        }
        return;
    }
    
    // Check for tie
    if (!gameState.board.includes('')) {
        gameState.gameOver = true;
        gameState.winner = 'tie';
        gameState.scores.ties++;
        updateScores();
        
        gameStatus.textContent = "It's a tie!";
        gameStatus.className = 'game-status status-tie';
        
        // Enable new game button for single player
        if (gameMode === 'single') {
            newGameBtn.disabled = false;
        }
        return;
    }
    
    // Switch player
    gameState.currentPlayer = gameState.currentPlayer === 'X' ? 'O' : 'X';
    gameStatus.textContent = `Player ${gameState.currentPlayer}'s turn`;
    gameStatus.className = 'game-status';
}

// Computer move
function computerMove() {
    if (gameState.gameOver) return;
    
    const move = getBestMove();
    makeMove(move, 'O');
}

// Get best move using minimax algorithm
function getBestMove() {
    // First, check if computer can win
    for (let i = 0; i < 9; i++) {
        if (gameState.board[i] === '') {
            gameState.board[i] = 'O';
            if (checkWinner('O')) {
                gameState.board[i] = '';
                return i;
            }
            gameState.board[i] = '';
        }
    }
    
    // Check if player can win and block
    for (let i = 0; i < 9; i++) {
        if (gameState.board[i] === '') {
            gameState.board[i] = 'X';
            if (checkWinner('X')) {
                gameState.board[i] = '';
                return i;
            }
            gameState.board[i] = '';
        }
    }
    
    // Take center if available
    if (gameState.board[4] === '') return 4;
    
    // Take corners
    const corners = [0, 2, 6, 8];
    const availableCorners = corners.filter(i => gameState.board[i] === '');
    if (availableCorners.length > 0) {
        return availableCorners[Math.floor(Math.random() * availableCorners.length)];
    }
    
    // Take any available space
    const available = gameState.board.map((cell, i) => cell === '' ? i : null).filter(i => i !== null);
    return available[Math.floor(Math.random() * available.length)];
}

// Check winner
function checkWinner(player) {
    const winningCombinations = [
        [0, 1, 2], [3, 4, 5], [6, 7, 8],
        [0, 3, 6], [1, 4, 7], [2, 5, 8],
        [0, 4, 8], [2, 4, 6]
    ];
    
    for (let combination of winningCombinations) {
        const [a, b, c] = combination;
        if (gameState.board[a] === player && 
            gameState.board[b] === player && 
            gameState.board[c] === player) {
            // Highlight winning cells
            combination.forEach(index => {
                cells[index].classList.add('winning-line');
            });
            return true;
        }
    }
    return false;
}

// Update board display
function updateBoard() {
    cells.forEach((cell, index) => {
        cell.textContent = gameState.board[index];
        cell.className = 'cell';
        if (gameState.board[index] === 'X') {
            cell.classList.add('x');
        } else if (gameState.board[index] === 'O') {
            cell.classList.add('o');
        }
    });
}

// Update scores
function updateScores() {
    scoreX.textContent = gameState.scores.X;
    scoreO.textContent = gameState.scores.O;
    scoreTies.textContent = gameState.scores.ties;
}

// Reset game
function resetGame() {
    gameState.board = ['', '', '', '', '', '', '', '', ''];
    gameState.currentPlayer = 'X';
    gameState.gameOver = false;
    gameState.winner = null;
    
    cells.forEach(cell => {
        cell.textContent = '';
        cell.className = 'cell';
    });
    
    gameStatus.textContent = "Player X's turn";
    gameStatus.className = 'game-status';
}

// Start new game
function startNewGame() {
    if (gameMode === 'multiplayer' && socket && roomId) {
        socket.emit('playAgain', { roomId });
    } else {
        resetGame();
        newGameBtn.textContent = 'New Game';
        newGameBtn.disabled = false;
    }
}
