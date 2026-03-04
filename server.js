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

// Socket.IO for multiplayer Tic Tac Toe

// Middleware to log all socket events
io.use((socket, next) => {
    const timestamp = new Date().toISOString();
    console.log(`[${timestamp}] Socket middleware - Connection attempt: ${socket.id}, Transport: ${socket.conn.transport.name}, Origin: ${socket.handshake.headers.origin || 'N/A'}`);
    next();
});

io.on('connection', (socket) => {
    const connectionTime = new Date().toISOString();
    console.log(`[${connectionTime}] Socket connected: ${socket.id} - Total clients: ${io.engine.clientsCount}, Transport: ${socket.conn.transport.name}`);
    
    // Log connection details
    console.log(`[${connectionTime}] Connection details - Socket: ${socket.id}, IP: ${socket.handshake.address}, User-Agent: ${socket.handshake.headers['user-agent']?.substring(0, 50) || 'N/A'}`);
    
    // Handle connection errors
    socket.on('connect_error', (error) => {
        const timestamp = new Date().toISOString();
        console.error(`[${timestamp}] Socket connection error: ${socket.id}, Error: ${error.message}`);
    });
    
    // Log all incoming events for debugging
    const originalEmit = socket.emit;
    socket.emit = function(event, ...args) {
        const timestamp = new Date().toISOString();
        console.log(`[${timestamp}] Outgoing event - Socket: ${socket.id}, Event: ${event}`);
        return originalEmit.apply(this, arguments);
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
    
    // Disconnect
    socket.on('disconnect', (reason) => {
        const timestamp = new Date().toISOString();
        console.log(`[${timestamp}] Socket disconnected: ${socket.id}, Reason: ${reason}, Total clients: ${io.engine.clientsCount}`);
        
        // Clean up rooms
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

// Start server
server.listen(PORT, () => {
    console.log(`Hangman Game Server running on http://localhost:${PORT}`);
    console.log(`Press Ctrl+C to stop the server`);
});