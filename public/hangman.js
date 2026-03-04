// Check authentication
async function checkAuth() {
    try {
        const response = await fetch('/api/user', {
            credentials: 'include' // Include credentials for session
        });
        const data = await response.json();
        
        if (!data.loggedIn) {
            window.location.href = '/';
            return;
        }
        
        document.getElementById('welcomeUser').textContent = data.username;
    } catch (error) {
        console.error('Auth check failed:', error);
        window.location.href = '/';
    }
}

// Logout functionality
document.getElementById('logoutBtn').addEventListener('click', function() {
    fetch('/api/logout', {
        method: 'POST',
        credentials: 'include' // Include credentials for session
    }).then(() => {
        sessionStorage.removeItem('currentUser');
        window.location.href = '/';
    });
});

// Initialize on page load
document.addEventListener('DOMContentLoaded', checkAuth);

// Word list - categories: animals, countries, fruits, sports, technology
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

// Game state
let currentWord = '';
let guessedLetters = [];
let wrongLetters = [];
let maxGuesses = 6;
let gameOver = false;

// DOM elements
const canvas = document.getElementById('hangmanCanvas');
const ctx = canvas.getContext('2d');
const wordDisplay = document.getElementById('wordDisplay');
const wrongGuessesDisplay = document.getElementById('wrongGuesses');
const guessesLeftDisplay = document.getElementById('guessesLeft');
const keyboard = document.getElementById('keyboard');
const message = document.getElementById('message');
const newGameBtn = document.getElementById('newGameBtn');

// Initialize game
function initGame() {
    // Reset game state
    currentWord = wordList[Math.floor(Math.random() * wordList.length)];
    guessedLetters = [];
    wrongLetters = [];
    gameOver = false;
    
    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Reset displays
    wordDisplay.textContent = '';
    wrongGuessesDisplay.textContent = '';
    guessesLeftDisplay.textContent = maxGuesses;
    message.textContent = '';
    message.className = 'message';
    
    // Create keyboard
    createKeyboard();
    
    // Display word with underscores
    updateWordDisplay();
    
    // Draw base gallows
    drawGallows();
}

// Create keyboard buttons
function createKeyboard() {
    keyboard.innerHTML = '';
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    
    for (let letter of letters) {
        const button = document.createElement('button');
        button.className = 'key';
        button.textContent = letter;
        button.dataset.letter = letter;
        button.addEventListener('click', () => handleGuess(letter));
        keyboard.appendChild(button);
    }
}

// Update word display
function updateWordDisplay() {
    let display = '';
    for (let letter of currentWord) {
        if (guessedLetters.includes(letter)) {
            display += letter + ' ';
        } else {
            display += '_ ';
        }
    }
    wordDisplay.textContent = display.trim();
}

// Handle letter guess
function handleGuess(letter) {
    if (gameOver || guessedLetters.includes(letter) || wrongLetters.includes(letter)) {
        return;
    }
    
    const button = document.querySelector(`.key[data-letter="${letter}"]`);
    
    if (currentWord.includes(letter)) {
        // Correct guess
        guessedLetters.push(letter);
        button.classList.add('correct');
        updateWordDisplay();
        
        // Check for win
        if (checkWin()) {
            endGame(true);
        }
    } else {
        // Wrong guess
        wrongLetters.push(letter);
        button.classList.add('wrong');
        button.disabled = true;
        
        // Update displays
        wrongGuessesDisplay.textContent = wrongLetters.join(' ');
        guessesLeftDisplay.textContent = maxGuesses - wrongLetters.length;
        
        // Draw hangman part
        drawHangmanPart(wrongLetters.length);
        
        // Check for loss
        if (wrongLetters.length >= maxGuesses) {
            endGame(false);
        }
    }
    
    // Disable button after guess
    button.disabled = true;
}

// Check if player won
function checkWin() {
    for (let letter of currentWord) {
        if (!guessedLetters.includes(letter)) {
            return false;
        }
    }
    return true;
}

// End game
function endGame(won) {
    gameOver = true;
    
    // Disable all keys
    document.querySelectorAll('.key').forEach(key => {
        key.disabled = true;
    });
    
    if (won) {
        message.textContent = '🎉 Congratulations! You won! 🎉';
        message.className = 'message win';
        
        // Reveal word with animation effect
        wordDisplay.textContent = currentWord.split('').join(' ');
        
        // Trigger win animations
        createConfetti();
        wordDisplay.classList.add('win-glow');
    } else {
        message.textContent = `😢 Game Over! The word was: ${currentWord}`;
        message.className = 'message lose';
        
        // Show the full word
        wordDisplay.textContent = currentWord.split('').join(' ');
        
        // Trigger loss animations
        createSadFaces();
        document.body.classList.add('lose-shake');
    }
}

// Confetti animation for wins
function createConfetti() {
    const container = document.getElementById('animationContainer');
    const colors = ['#ff0000', '#00ff00', '#0000ff', '#ffff00', '#ff00ff', '#00ffff', '#ffa500', '#800080'];
    
    for (let i = 0; i < 50; i++) {
        const confetti = document.createElement('div');
        confetti.className = 'confetti';
        confetti.style.left = Math.random() * 100 + '%';
        confetti.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
        confetti.style.animationDelay = Math.random() * 2 + 's';
        confetti.style.width = (Math.random() * 10 + 5) + 'px';
        confetti.style.height = (Math.random() * 10 + 5) + 'px';
        container.appendChild(confetti);
        
        // Remove after animation
        setTimeout(() => confetti.remove(), 3000);
    }
}

// Sad face rain for losses
function createSadFaces() {
    const container = document.getElementById('animationContainer');
    const sadFaces = ['😢', '😭', '💔', '😞', '😔', '😟'];
    
    for (let i = 0; i < 20; i++) {
        const sadFace = document.createElement('div');
        sadFace.className = 'sad-face';
        sadFace.textContent = sadFaces[Math.floor(Math.random() * sadFaces.length)];
        sadFace.style.left = Math.random() * 100 + '%';
        sadFace.style.animationDelay = Math.random() * 1.5 + 's';
        container.appendChild(sadFace);
        
        // Remove after animation
        setTimeout(() => sadFace.remove(), 2000);
    }
}

// Draw gallows (base structure)
function drawGallows() {
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    
    // Base
    ctx.beginPath();
    ctx.moveTo(20, 230);
    ctx.lineTo(100, 230);
    ctx.stroke();
    
    // Vertical pole
    ctx.beginPath();
    ctx.moveTo(60, 230);
    ctx.lineTo(60, 20);
    ctx.stroke();
    
    // Top beam
    ctx.beginPath();
    ctx.moveTo(60, 20);
    ctx.lineTo(150, 20);
    ctx.stroke();
    
    // Rope
    ctx.beginPath();
    ctx.moveTo(150, 20);
    ctx.lineTo(150, 50);
    ctx.stroke();
}

// Draw hangman parts based on wrong guesses
function drawHangmanPart(wrongCount) {
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    
    switch (wrongCount) {
        case 1: // Head
            ctx.beginPath();
            ctx.arc(150, 70, 20, 0, Math.PI * 2);
            ctx.stroke();
            // Face
            ctx.strokeStyle = '#666';
            ctx.lineWidth = 2;
            // Left eye
            ctx.beginPath();
            ctx.moveTo(142, 65);
            ctx.lineTo(146, 69);
            ctx.moveTo(146, 65);
            ctx.lineTo(142, 69);
            ctx.stroke();
            // Right eye
            ctx.beginPath();
            ctx.moveTo(154, 65);
            ctx.lineTo(158, 69);
            ctx.moveTo(158, 65);
            ctx.lineTo(154, 69);
            ctx.stroke();
            // Mouth
            ctx.beginPath();
            ctx.arc(150, 75, 6, 0.2, Math.PI - 0.2);
            ctx.stroke();
            break;
            
        case 2: // Body
            ctx.strokeStyle = '#333';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(150, 90);
            ctx.lineTo(150, 160);
            ctx.stroke();
            break;
            
        case 3: // Left arm
            ctx.beginPath();
            ctx.moveTo(150, 110);
            ctx.lineTo(110, 130);
            ctx.stroke();
            break;
            
        case 4: // Right arm
            ctx.beginPath();
            ctx.moveTo(150, 110);
            ctx.lineTo(190, 130);
            ctx.stroke();
            break;
            
        case 5: // Left leg
            ctx.beginPath();
            ctx.moveTo(150, 160);
            ctx.lineTo(120, 200);
            ctx.stroke();
            break;
            
        case 6: // Right leg
            ctx.beginPath();
            ctx.moveTo(150, 160);
            ctx.lineTo(180, 200);
            ctx.stroke();
            break;
    }
}

// Keyboard support
document.addEventListener('keydown', (e) => {
    if (gameOver) return;
    
    const letter = e.key.toUpperCase();
    if (/^[A-Z]$/.test(letter)) {
        handleGuess(letter);
    }
});

// New game button
newGameBtn.addEventListener('click', initGame);

// Start game on page load
initGame();