const express = require('express');
const session = require('express-session');
const path = require('path');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// Session middleware
app.use(session({
    secret: 'hangman-secret-key-2024',
    resave: false,
    saveUninitialized: true,
    cookie: { 
        secure: false,
        httpOnly: true,
        sameSite: 'lax'
    },
    name: 'game.sid'
}));

// Trust proxy for sessions behind reverse proxy
app.set('trust proxy', 1);

// In-memory user storage (for demo purposes)
const users = ['player1', 'player2', 'player3', 'admin'];

// Word list for hangman
const wordList = [
    // Animals
    'ELEPHANT', 'GIRAFFE', 'DOLPHIN', 'PENGUIN', 'KANGAROO', 'BUTTERFLY', 'OCTOPUS', 'CHEETAH', 'RHINOCEROS', 'CROCODILE',
    // Countries
    'AUSTRALIA', 'BRAZIL', 'CANADA', 'DENMARK', 'EGYPT', 'FRANCE', 'GERMANY', 'ICELAND', 'JAPAN', 'MEXICO',
    // Fruits
    'APPLE', 'BANANA', 'CHERRY', 'DRAGONFRUIT', 'GRAPEFRUIT', 'KIWI', 'MANGO', 'ORANGE', 'PINEAPPLE', 'STRAWBERRY',
    // Sports
    'BASKETBALL', 'CRICKET', 'FOOTBALL', 'GOLF', 'HOCKEY', 'SWIMMING', 'TENNIS', 'VOLLEYBALL', 'WRESTLING', 'CYCLING',
    // Technology
    'COMPUTER', 'INTERNET', 'KEYBOARD', 'MONITOR', 'PROGRAMMING', 'SOFTWARE', 'DATABASE', 'ALGORITHM', 'CYBERSECURITY', 'SMARTPHONE'
];

// Store active games in memory
const games = {};

// Multiplayer Tic Tac Toe rooms
const tttRooms = {};

// Middleware to check if user is logged in
function requireAuth(req, res, next) {
    if (req.session && req.session.username) {
        return next();
    }
    console.log('Unauthorized access attempt');
    res.status(401).json({ success: false, message: 'Unauthorized' });
    //res.redirect('/');
}

// Routes
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/menu', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'menu.html'));
});

app.get('/hangman', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'hangman.html'));
});

app.get('/tictactoe', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'tictactoe.html'));
});

app.get('/voxelshooter', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'voxelshooter.html'));
});

app.get('/cyborg-terminator', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'cyborg-terminator.html'));
});

// API: Login
app.post('/api/login', (req, res) => {
    const { username } = req.body;
    
    if (!username || username.trim() === '') {
        return res.status(400).json({ success: false, message: 'Username is required' });
    }
    
    // Store username in session
    req.session.username = username.trim();
    
    res.json({ success: true, message: 'Login successful', username: username.trim() });
});

// API: Logout
app.post('/api/logout', (req, res) => {
    req.session.destroy((err) => {
        if (err) {
            return res.status(500).json({ success: false, message: 'Logout failed' });
        }
        res.json({ success: true, message: 'Logout successful' });
    });
});

// API: Get current user
app.get('/api/user', (req, res) => {
    console.log('User info requested');
    console.log('Session data:', req.session.username);
    if (req.session && req.session.username) {
        res.json({ loggedIn: true, username: req.session.username });
    } else {
        res.json({ loggedIn: false });
    }
});

// API: Start new hangman game
app.post('/api/hangman/new', requireAuth, (req, res) => {
    const username = req.session.username;
    const word = wordList[Math.floor(Math.random() * wordList.length)];
    
    games[username] = {
        word: word,
        guessedLetters: [],
        wrongLetters: [],
        maxGuesses: 6,
        gameOver: false,
        won: false
    };
    
    // Return game state without revealing the word
    res.json({
        success: true,
        wordLength: word.length,
        guessedLetters: [],
        wrongLetters: [],
        guessesLeft: 6,
        gameOver: false,
        displayWord: getDisplayWord(games[username])
    });
});

// API: Make a guess
app.post('/api/hangman/guess', requireAuth, (req, res) => {
    const username = req.session.username;
    const { letter } = req.body;
    
    if (!games[username]) {
        return res.status(400).json({ success: false, message: 'No active game' });
    }
    
    const game = games[username];
    
    if (game.gameOver) {
        return res.json({
            success: true,
            message: 'Game is already over',
            gameOver: true,
            won: game.won,
            word: game.word
        });
    }
    
    const upperLetter = letter.toUpperCase();
    
    // Check if letter already guessed
    if (game.guessedLetters.includes(upperLetter) || game.wrongLetters.includes(upperLetter)) {
        return res.json({
            success: false,
            message: 'Letter already guessed',
            alreadyGuessed: true,
            displayWord: getDisplayWord(game),
            guessedLetters: game.guessedLetters,
            wrongLetters: game.wrongLetters,
            guessesLeft: game.maxGuesses - game.wrongLetters.length,
            gameOver: game.gameOver
        });
    }
    
    // Check if letter is in word
    if (game.word.includes(upperLetter)) {
        game.guessedLetters.push(upperLetter);
        
        // Check for win
        const displayWord = getDisplayWord(game);
        const wordComplete = !displayWord.includes('_');
        
        if (wordComplete) {
            game.gameOver = true;
            game.won = true;
        }
        
        res.json({
            success: true,
            correct: true,
            displayWord: displayWord,
            guessedLetters: game.guessedLetters,
            wrongLetters: game.wrongLetters,
            guessesLeft: game.maxGuesses - game.wrongLetters.length,
            gameOver: game.gameOver,
            won: game.won,
            word: game.gameOver ? game.word : undefined
        });
    } else {
        game.wrongLetters.push(upperLetter);
        
        // Check for loss
        if (game.wrongLetters.length >= game.maxGuesses) {
            game.gameOver = true;
            game.won = false;
        }
        
        res.json({
            success: true,
            correct: false,
            displayWord: getDisplayWord(game),
            guessedLetters: game.guessedLetters,
            wrongLetters: game.wrongLetters,
            guessesLeft: game.maxGuesses - game.wrongLetters.length,
            gameOver: game.gameOver,
            won: game.won,
            word: game.gameOver ? game.word : undefined
        });
    }
});

// API: Get current game state
app.get('/api/hangman/state', requireAuth, (req, res) => {
    const username = req.session.username;
    
    if (!games[username]) {
        return res.status(400).json({ success: false, message: 'No active game' });
    }
    
    const game = games[username];
    
    res.json({
        success: true,
        displayWord: getDisplayWord(game),
        guessedLetters: game.guessedLetters,
        wrongLetters: game.wrongLetters,
        guessesLeft: game.maxGuesses - game.wrongLetters.length,
        gameOver: game.gameOver,
        won: game.won,
        word: game.gameOver ? game.word : undefined
    });
});

// Helper function to get display word
function getDisplayWord(game) {
    let display = '';
    for (let letter of game.word) {
        if (game.guessedLetters.includes(letter)) {
            display += letter + ' ';
        } else {
            display += '_ ';
        }
    }
    return display.trim();
}

// Single-player Tic Tac Toe API endpoints
app.post('/api/tictactoe/new', requireAuth, (req, res) => {
    const username = req.session.username;
    
    if (!games[username + '_tictactoe']) {
        games[username + '_tictactoe'] = {};
    }
    
    games[username + '_tictactoe'] = {
        board: ['', '', '', '', '', '', '', '', ''],
        currentPlayer: 'X',
        gameOver: false,
        winner: null,
        scores: { X: 0, O: 0, ties: 0 }
    };
    
    res.json({
        success: true,
        board: games[username + '_tictactoe'].board,
        currentPlayer: 'X',
        gameOver: false,
        scores: games[username + '_tictactoe'].scores
    });
});

app.post('/api/tictactoe/move', requireAuth, (req, res) => {
    const username = req.session.username;
    const { index } = req.body;
    
    if (!games[username + '_tictactoe']) {
        return res.status(400).json({ success: false, message: 'No active game' });
    }
    
    const game = games[username + '_tictactoe'];
    
    if (game.gameOver || game.board[index] !== '') {
        return res.json({
            success: false,
            message: 'Invalid move',
            board: game.board,
            currentPlayer: game.currentPlayer,
            gameOver: game.gameOver
        });
    }
    
    game.board[index] = game.currentPlayer;
    
    // Check for winner
    const winningCombinations = [
        [0, 1, 2], [3, 4, 5], [6, 7, 8],
        [0, 3, 6], [1, 4, 7], [2, 5, 8],
        [0, 4, 8], [2, 4, 6]
    ];
    
    let winner = null;
    for (let combo of winningCombinations) {
        const [a, b, c] = combo;
        if (game.board[a] && game.board[a] === game.board[b] && game.board[a] === game.board[c]) {
            winner = game.board[a];
            break;
        }
    }
    
    if (winner) {
        game.gameOver = true;
        game.winner = winner;
        game.scores[winner]++;
    } else if (!game.board.includes('')) {
        game.gameOver = true;
        game.winner = 'tie';
        game.scores.ties++;
    } else {
        game.currentPlayer = game.currentPlayer === 'X' ? 'O' : 'X';
    }
    
    res.json({
        success: true,
        board: game.board,
        currentPlayer: game.currentPlayer,
        gameOver: game.gameOver,
        winner: game.winner,
        scores: game.scores
    });
});

// Socket.IO for multiplayer games

// Track all connected sockets
const connectedSockets = new Map();

// Voxel Shooter players
const voxelPlayers = new Map();

// Middleware to log all socket events
io.use((socket, next) => {
    const timestamp = new Date().toISOString();
    console.log(`[${timestamp}] ============================================`);
    console.log(`[${timestamp}] 🟡 SOCKET CONNECTION ATTEMPT`);
    console.log(`[${timestamp}] ============================================`);
    console.log(`[${timestamp}] Socket ID: ${socket.id}`);
    console.log(`[${timestamp}] Transport: ${socket.conn.transport.name}`);
    console.log(`[${timestamp}] Origin: ${socket.handshake.headers.origin || 'N/A'}`);
    console.log(`[${timestamp}] IP Address: ${socket.handshake.address}`);
    console.log(`[${timestamp}] Query Params:`, socket.handshake.query);
    console.log(`[${timestamp}] Auth Token: ${socket.handshake.auth?.token ? 'Present' : 'None'}`);
    console.log(`[${timestamp}] Secure: ${socket.handshake.secure}`);
    console.log(`[${timestamp}] ============================================`);
    next();
});

io.on('connection', (socket) => {
    const connectionTime = new Date().toISOString();
    const connectionStartTime = Date.now();
    console.log(`[${connectionTime}] ============================================`);
    console.log(`[${connectionTime}] 🟢 SOCKET CONNECTED SUCCESSFULLY`);
    console.log(`[${connectionTime}] ============================================`);
    console.log(`[${connectionTime}] Socket ID: ${socket.id}`);
    console.log(`[${connectionTime}] Connection Time: ${connectionTime}`);
    console.log(`[${connectionTime}] Total Connected Clients: ${io.engine.clientsCount}`);
    console.log(`[${connectionTime}] Transport: ${socket.conn.transport.name}`);
    console.log(`[${connectionTime}] IP Address: ${socket.handshake.address}`);
    console.log(`[${connectionTime}] User-Agent: ${socket.handshake.headers['user-agent']?.substring(0, 80) || 'N/A'}`);
    console.log(`[${connectionTime}] Query Params:`, socket.handshake.query);
    console.log(`[${connectionTime}] Rooms on Connect: ${Array.from(socket.rooms).join(', ') || 'None'}`);
    console.log(`[${connectionTime}] ============================================`);
    
    // Handle connection errors
    socket.on('connect_error', (error) => {
        const timestamp = new Date().toISOString();
        console.error(`[${timestamp}] ============================================`);
        console.error(`[${timestamp}] 🔴 SOCKET CONNECTION ERROR`);
        console.error(`[${timestamp}] ============================================`);
        console.error(`[${timestamp}] Socket ID: ${socket.id}`);
        console.error(`[${timestamp}] Error Message: ${error.message}`);
        console.error(`[${timestamp}] Error Stack: ${error.stack?.substring(0, 200) || 'N/A'}`);
        console.error(`[${timestamp}] ============================================`);
    });
    
    // Handle reconnect attempts
    socket.on('reconnect_attempt', (attemptNumber) => {
        const timestamp = new Date().toISOString();
        console.log(`[${timestamp}] 🔄 Reconnect attempt - Socket: ${socket.id}, Attempt: ${attemptNumber}`);
    });
    
    // Handle successful reconnect
    socket.on('reconnect', (attemptNumber) => {
        const timestamp = new Date().toISOString();
        console.log(`[${timestamp}] ✅ Reconnect successful - Socket: ${socket.id}, After ${attemptNumber} attempts`);
    });
    
    // Handle reconnect failure
    socket.on('reconnect_failed', () => {
        const timestamp = new Date().toISOString();
        console.error(`[${timestamp}] ❌ Reconnect failed - Socket: ${socket.id}`);
    });
    
    // Log all incoming events for debugging
    const originalOn = socket.on;
    socket.on = function(event, handler) {
        if (event !== 'disconnect' && event !== 'connect_error') {
            const wrappedHandler = function(...args) {
                const timestamp = new Date().toISOString();
                const dataPreview = args.length > 0 ? JSON.stringify(args[0]).substring(0, 200) : 'no data';
                console.log(`[${timestamp}] Incoming event - Socket: ${socket.id}, Event: ${event}, Data: ${dataPreview}`);
                return handler.apply(this, args);
            };
            return originalOn.call(this, event, wrappedHandler);
        }
        return originalOn.call(this, event, handler);
    };
    
    // Log all outgoing events
    const originalEmit = socket.emit;
    socket.emit = function(event, ...args) {
        const timestamp = new Date().toISOString();
        const dataPreview = args.length > 0 ? JSON.stringify(args[0]).substring(0, 200) : 'no data';
        console.log(`[${timestamp}] Outgoing event - Socket: ${socket.id}, Event: ${event}, Data: ${dataPreview}`);
        return originalEmit.apply(this, arguments);
    };
    
    // Log when socket joins/leaves rooms
    const originalJoin = socket.join;
    socket.join = function(room) {
        const timestamp = new Date().toISOString();
        console.log(`[${timestamp}] Socket joining room - Socket: ${socket.id}, Room: ${room}`);
        return originalJoin.apply(this, arguments);
    };
    
    const originalLeave = socket.leave;
    socket.leave = function(room) {
        const timestamp = new Date().toISOString();
        console.log(`[${timestamp}] Socket leaving room - Socket: ${socket.id}, Room: ${room}`);
        return originalLeave.apply(this, arguments);
    };
    
    // Join a room
    socket.on('joinRoom', (data) => {
        const { roomId, username, mode } = data;
        const timestamp = new Date().toISOString();
        
        console.log(`[${timestamp}] joinRoom event - Socket: ${socket.id}, User: ${username}, Room: ${roomId}, Mode: ${mode}`);
        
        if (mode === 'multiplayer') {
            // Multiplayer mode
            if (!tttRooms[roomId]) {
                // Create new room
                tttRooms[roomId] = {
                    roomId: roomId,
                    players: [],
                    board: ['', '', '', '', '', '', '', '', ''],
                    currentPlayer: 'X',
                    gameOver: false,
                    winner: null,
                    status: 'waiting'
                };
                console.log(`[${timestamp}] Room created: ${roomId}`);
            }
            
            const room = tttRooms[roomId];
            
            if (room.players.length >= 2) {
                console.log(`[${timestamp}] Room full rejected - Room: ${roomId}, Socket: ${socket.id}, User: ${username}`);
                socket.emit('roomFull', { message: 'Room is full' });
                return;
            }
            
            // Add player to room
            const playerSymbol = room.players.length === 0 ? 'X' : 'O';
            room.players.push({
                id: socket.id,
                username: username,
                symbol: playerSymbol
            });
            
            socket.join(roomId);
            socket.roomId = roomId;
            socket.playerSymbol = playerSymbol;
            
            console.log(`[${timestamp}] Player joined room - Room: ${roomId}, Socket: ${socket.id}, User: ${username}, Symbol: ${playerSymbol}, Players: ${room.players.length}/2`);
            
            socket.emit('joinedRoom', {
                roomId: roomId,
                playerSymbol: playerSymbol,
                players: room.players.map(p => p.username)
            });
            
            // Notify other player
            socket.to(roomId).emit('playerJoined', {
                username: username,
                players: room.players.map(p => p.username)
            });
            
            // Start game if 2 players
            if (room.players.length === 2) {
                room.status = 'playing';
                console.log(`[${timestamp}] Game started - Room: ${roomId}, Players: ${room.players.map(p => p.username).join(' vs ')}`);
                io.to(roomId).emit('gameStart', {
                    currentPlayer: 'X',
                    players: room.players.map(p => ({ username: p.username, symbol: p.symbol }))
                });
            }
        } else if (mode === 'single') {
            // Single player mode - create private room
            socket.join(roomId);
            socket.roomId = roomId;
            socket.playerSymbol = 'X';
            
            console.log(`[${timestamp}] Single player room joined - Room: ${roomId}, Socket: ${socket.id}, User: ${username}`);
            
            socket.emit('joinedRoom', {
                roomId: roomId,
                playerSymbol: 'X',
                mode: 'single'
            });
        }
    });
    
    // Make a move
    socket.on('makeMove', (data) => {
        const { roomId, index, symbol } = data;
        const timestamp = new Date().toISOString();
        const room = tttRooms[roomId];
        
        console.log(`[${timestamp}] makeMove event - Socket: ${socket.id}, Room: ${roomId}, Index: ${index}, Symbol: ${symbol}`);
        
        if (!room || room.gameOver || room.board[index] !== '') {
            console.log(`[${timestamp}] Invalid move rejected - Room: ${roomId}, Socket: ${socket.id}, Reason: ${!room ? 'Room not found' : room.gameOver ? 'Game over' : 'Cell occupied'}`);
            socket.emit('invalidMove', { message: 'Invalid move' });
            return;
        }
        
        // Check if it's the player's turn
        if (symbol !== room.currentPlayer) {
            console.log(`[${timestamp}] Move rejected - Not player's turn - Room: ${roomId}, Socket: ${socket.id}, Symbol: ${symbol}, Current: ${room.currentPlayer}`);
            socket.emit('invalidMove', { message: 'Not your turn' });
            return;
        }
        
        room.board[index] = symbol;
        console.log(`[${timestamp}] Move executed - Room: ${roomId}, Socket: ${socket.id}, Symbol: ${symbol}, Index: ${index}`);
        
        // Check for winner
        const winningCombinations = [
            [0, 1, 2], [3, 4, 5], [6, 7, 8],
            [0, 3, 6], [1, 4, 7], [2, 5, 8],
            [0, 4, 8], [2, 4, 6]
        ];
        
        let winner = null;
        for (let combo of winningCombinations) {
            const [a, b, c] = combo;
            if (room.board[a] && room.board[a] === room.board[b] && room.board[a] === room.board[c]) {
                winner = room.board[a];
                break;
            }
        }
        
        if (winner) {
            room.gameOver = true;
            room.winner = winner;
            console.log(`[${timestamp}] Game over - Winner: ${winner}, Room: ${roomId}`);
            io.to(roomId).emit('gameOver', {
                winner: winner,
                board: room.board,
                winningCombo: winningCombinations.find(combo => {
                    const [a, b, c] = combo;
                    return room.board[a] === winner && room.board[b] === winner && room.board[c] === winner;
                })
            });
        } else if (!room.board.includes('')) {
            room.gameOver = true;
            room.winner = 'tie';
            console.log(`[${timestamp}] Game over - Tie, Room: ${roomId}`);
            io.to(roomId).emit('gameOver', {
                winner: 'tie',
                board: room.board
            });
        } else {
            room.currentPlayer = room.currentPlayer === 'X' ? 'O' : 'X';
            console.log(`[${timestamp}] Turn switched - Room: ${roomId}, Next: ${room.currentPlayer}`);
            io.to(roomId).emit('moveMade', {
                board: room.board,
                currentPlayer: room.currentPlayer,
                lastMove: { index, symbol }
            });
        }
    });
    
    // Play again
    socket.on('playAgain', (data) => {
        const { roomId } = data;
        const timestamp = new Date().toISOString();
        const room = tttRooms[roomId];
        
        console.log(`[${timestamp}] playAgain event - Socket: ${socket.id}, Room: ${roomId}`);
        
        if (room) {
            room.board = ['', '', '', '', '', '', '', '', ''];
            room.currentPlayer = 'X';
            room.gameOver = false;
            room.winner = null;
            
            console.log(`[${timestamp}] Game restarted - Room: ${roomId}`);
            io.to(roomId).emit('gameRestart', {
                currentPlayer: 'X',
                board: room.board
            });
        } else {
            console.log(`[${timestamp}] playAgain failed - Room not found: ${roomId}`);
        }
    });
    
    // Leave room
    socket.on('leaveRoom', (data) => {
        const { roomId } = data;
        const timestamp = new Date().toISOString();
        const room = tttRooms[roomId];
        
        console.log(`[${timestamp}] leaveRoom event - Socket: ${socket.id}, Room: ${roomId}`);
        
        if (room) {
            const player = room.players.find(p => p.id === socket.id);
            room.players = room.players.filter(p => p.id !== socket.id);
            console.log(`[${timestamp}] Player left room - Room: ${roomId}, Socket: ${socket.id}, User: ${player?.username || 'Unknown'}, Remaining: ${room.players.length}`);
            
            socket.to(roomId).emit('playerLeft', {
                message: 'Opponent left the game'
            });
            
            if (room.players.length === 0) {
                delete tttRooms[roomId];
                console.log(`[${timestamp}] Room deleted (empty) - Room: ${roomId}`);
            }
        }
        
        socket.leave(roomId);
    });
    
    // ============================================
    // VOXEL SHOOTER EVENTS
    // ============================================
    
    socket.on('joinGame', (data) => {
        const timestamp = new Date().toISOString();
        const { gameType, username } = data;
        
        console.log(`[${timestamp}] 🎮 joinGame event - Socket: ${socket.id}, GameType: ${gameType}, Username: ${username}`);
        
        if (gameType === 'voxelshooter') {
            // Use provided username or generate one
            const playerUsername = username || `Player_${socket.id.substr(0, 6)}`;
            
            // Add to voxel players
            voxelPlayers.set(socket.id, {
                id: socket.id,
                username: playerUsername,
                position: { x: 0, y: 3, z: 0 },
                health: 100,
                joinedAt: timestamp
            });
            
            console.log(`[${timestamp}] ✅ Voxel Shooter player joined: ${socket.id}`);
            console.log(`[${timestamp}] 📊 Total Voxel Shooter players: ${voxelPlayers.size}`);
            
            // Notify player they're in
            socket.emit('joinedGame', {
                gameType: 'voxelshooter',
                playerId: socket.id,
                existingPlayers: Array.from(voxelPlayers.entries())
                    .filter(([id]) => id !== socket.id)
                    .map(([id, player]) => ({
                        id: id,
                        username: player.username,
                        position: player.position
                    }))
            });
            
            // Notify others
            socket.broadcast.emit('playerJoined', {
                id: socket.id,
                username: voxelPlayers.get(socket.id).username,
                position: { x: 0, y: 3, z: 0 }
            });
        }
    });
    
    socket.on('playerMove', (data) => {
        const timestamp = new Date().toISOString();
        const player = voxelPlayers.get(socket.id);
        
        if (player) {
            // Log player movement with throttling (every 5 seconds or on significant movement)
            const lastLogTime = player.lastMoveLog || 0;
            const now = Date.now();
            const timeSinceLastLog = now - lastLogTime;
            
            // Calculate distance moved
            const prevPos = player.position || { x: 0, y: 3, z: 0 };
            const newPos = data.position;
            const distance = Math.sqrt(
                Math.pow(newPos.x - prevPos.x, 2) +
                Math.pow(newPos.y - prevPos.y, 2) +
                Math.pow(newPos.z - prevPos.z, 2)
            );
            
            // Log if significant movement or enough time has passed
            if (timeSinceLastLog > 5000 || distance > 5) {
                console.log(`[${timestamp}] 🏃 Player moved - Socket: ${socket.id}, User: ${player.username}, Pos: (${newPos.x.toFixed(2)}, ${newPos.y.toFixed(2)}, ${newPos.z.toFixed(2)}), Distance: ${distance.toFixed(2)}`);
                player.lastMoveLog = now;
            }
            
            player.position = data.position;
            player.rotation = data.rotation;
            
            // Broadcast to other players
            socket.broadcast.emit('playerMoved', {
                id: socket.id,
                position: data.position,
                rotation: data.rotation
            });
        } else {
            console.log(`[${timestamp}] ⚠️ Player move received but player not found - Socket: ${socket.id}`);
        }
    });
    
    socket.on('playerShoot', (data) => {
        const timestamp = new Date().toISOString();
        const player = voxelPlayers.get(socket.id);
        const playerName = player ? player.username : 'Unknown';
        
        console.log(`[${timestamp}] 🔫 Player shoot - Socket: ${socket.id}, User: ${playerName}, Pos: (${data.position?.x?.toFixed(2)}, ${data.position?.y?.toFixed(2)}, ${data.position?.z?.toFixed(2)}), Dir: (${data.direction?.x?.toFixed(2)}, ${data.direction?.y?.toFixed(2)}, ${data.direction?.z?.toFixed(2)})`);
        
        // Broadcast bullet to other players
        socket.broadcast.emit('bulletFired', {
            playerId: socket.id,
            position: data.position,
            direction: data.direction
        });
    });
    
    socket.on('playerHit', (data) => {
        const timestamp = new Date().toISOString();
        console.log(`[${timestamp}] 💥 Player hit - Shooter: ${socket.id}, Target: ${data.targetId}, Damage: ${data.damage}`);
        
        // Get shooter info
        const shooter = voxelPlayers.get(socket.id);
        const shooterName = shooter ? shooter.username : 'Unknown';
        
        // notify the victim so they can reduce health
        io.to(data.targetId).emit('playerHit', {
            damage: data.damage,
            position: data.position,
            killer: socket.id,
            killerName: shooterName
        });
        
        // also broadcast to everyone (including shooter) that this player took damage
        io.emit('playerDamaged', {
            targetId: data.targetId,
            damage: data.damage,
            position: data.position
        });
    });
    
    socket.on('playerDeath', (data) => {
        const player = voxelPlayers.get(socket.id);
        const killerId = data.killer;
        
        if (player) {
            console.log(`[${new Date().toISOString()}] 💀 Player died: ${socket.id}, Killer: ${killerId || 'none'}`);
            
            // Get killer info if available
            let killerName = 'Unknown';
            if (killerId) {
                const killer = voxelPlayers.get(killerId);
                if (killer) {
                    killerName = killer.username;
                    console.log(`[${new Date().toISOString()}] 🎯 Kill by: ${killerId} (${killerName})`);
                }
            }
            
            io.emit('playerKilled', {
                victim: socket.id,
                victimName: player.username,
                killer: killerId,
                killerName: killerName
            });
        }
    });
    
    socket.on('playerRespawn', (data) => {
        const player = voxelPlayers.get(socket.id);
        if (player) {
            player.position = data.position;
            player.health = 100;
            console.log(`[${new Date().toISOString()}] 🔄 Player respawned: ${socket.id}`);
        }
    });
    
    // Disconnect
    socket.on('disconnect', (reason) => {
        const timestamp = new Date().toISOString();
        const connectionDuration = Date.now() - connectionStartTime;
        const durationFormatted = {
            seconds: Math.floor(connectionDuration / 1000),
            minutes: Math.floor(connectionDuration / 60000),
            hours: Math.floor(connectionDuration / 3600000)
        };
        
        console.log(`[${timestamp}] ============================================`);
        console.log(`[${timestamp}] 🔴 SOCKET DISCONNECTED`);
        console.log(`[${timestamp}] ============================================`);
        console.log(`[${timestamp}] Socket ID: ${socket.id}`);
        console.log(`[${timestamp}] Disconnect Reason: ${reason}`);
        console.log(`[${timestamp}] Connection Duration: ${durationFormatted.hours}h ${durationFormatted.minutes % 60}m ${durationFormatted.seconds % 60}s`);
        console.log(`[${timestamp}] Total Remaining Clients: ${io.engine.clientsCount}`);
        console.log(`[${timestamp}] Was in Room: ${socket.roomId || 'None'}`);
        console.log(`[${timestamp}] Player Symbol: ${socket.playerSymbol || 'N/A'}`);
        console.log(`[${timestamp}] ============================================`);
        
        // Remove from voxel players
        if (voxelPlayers.has(socket.id)) {
            voxelPlayers.delete(socket.id);
            console.log(`[${timestamp}] 🎮 Voxel Shooter player left: ${socket.id}`);
            socket.broadcast.emit('playerLeft', { id: socket.id });
        }
        
        // Clean up Tic Tac Toe rooms
        for (const roomId in tttRooms) {
            const room = tttRooms[roomId];
            const playerIndex = room.players.findIndex(p => p.id === socket.id);
            
            if (playerIndex !== -1) {
                const player = room.players[playerIndex];
                room.players.splice(playerIndex, 1);
                console.log(`[${timestamp}] Player removed from room on disconnect - Room: ${roomId}, Socket: ${socket.id}, User: ${player?.username || 'Unknown'}`);
                
                socket.to(roomId).emit('playerLeft', {
                    message: 'Opponent disconnected'
                });
                
                if (room.players.length === 0) {
                    delete tttRooms[roomId];
                    console.log(`[${timestamp}] Room deleted (empty after disconnect) - Room: ${roomId}`);
                }
                break;
            }
        }
    });
});

// API: Get server status and connected players
app.get('/api/status', (req, res) => {
    const timestamp = new Date().toISOString();
    const status = {
        timestamp: timestamp,
        server: {
            port: PORT,
            uptime: process.uptime()
        },
        sockets: {
            totalConnected: io.engine.clientsCount,
            socketIds: Array.from(io.sockets?.sockets?.keys() || [])
        },
        games: {
            tictactoe: {
                rooms: Object.keys(tttRooms).length,
                roomDetails: Object.entries(tttRooms).map(([id, room]) => ({
                    roomId: id,
                    players: room.players.map(p => ({ username: p.username, symbol: p.symbol })),
                    status: room.status,
                    gameOver: room.gameOver
                }))
            },
            voxelshooter: {
                players: Array.from(voxelPlayers.entries()).map(([id, player]) => ({
                    socketId: id,
                    username: player.username,
                    position: player.position
                }))
            }
        }
    };
    res.json(status);
});

// Periodic status logging every 30 seconds
const statusLogInterval = setInterval(() => {
    const timestamp = new Date().toISOString();
    const totalSockets = io.engine.clientsCount;
    const tttRoomCount = Object.keys(tttRooms).length;
    const voxelPlayerCount = voxelPlayers.size;
    
    console.log(`[${timestamp}] 📊 SERVER STATUS`);
    console.log(`[${timestamp}]    Total Socket Connections: ${totalSockets}`);
    console.log(`[${timestamp}]    Active Tic Tac Toe Rooms: ${tttRoomCount}`);
    console.log(`[${timestamp}]    Active Voxel Shooter Players: ${voxelPlayerCount}`);
    console.log(`[${timestamp}]    Server Uptime: ${Math.floor(process.uptime())} seconds`);
    
    if (totalSockets > 0) {
        console.log(`[${timestamp}]    Connected Socket IDs: ${Array.from(io.sockets?.sockets?.keys() || []).join(', ')}`);
    }
}, 30000);

// Log uncaught errors
process.on('uncaughtException', (err) => {
    const timestamp = new Date().toISOString();
    console.error(`[${timestamp}] 🔥 UNCAUGHT EXCEPTION`);
    console.error(`[${timestamp}] Error: ${err.message}`);
    console.error(`[${timestamp}] Stack: ${err.stack}`);
});

process.on('unhandledRejection', (reason, promise) => {
    const timestamp = new Date().toISOString();
    console.error(`[${timestamp}] 🔥 UNHANDLED REJECTION`);
    console.error(`[${timestamp}] Reason: ${reason}`);
});

// Start server
server.listen(PORT, () => {
    console.log(`========================================`);
    console.log(`🎮 GAME SERVER STARTED`);
    console.log(`========================================`);
    console.log(`Server running on http://localhost:${PORT}`);
    console.log(`Status endpoint: http://localhost:${PORT}/api/status`);
    console.log(`Press Ctrl+C to stop the server`);
    console.log(`========================================`);
});
