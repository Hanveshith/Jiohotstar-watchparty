// JioHotstar Watch Party Content Script

let username = '';
let roomId = '';

// Initialize UI
function init() {
    console.log('JioHotstar Watch Party Content Script Loaded');
    createSetupUI();
}

function createSetupUI() {
    const setupOverlay = document.createElement('div');
    setupOverlay.id = 'wp-setup-overlay';
    setupOverlay.innerHTML = `
        <div class="wp-setup-card">
            <h2>Watch Party Setup</h2>
            <input type="text" id="wp-username" class="wp-setup-input" placeholder="Enter Username" />
            <input type="text" id="wp-roomid" class="wp-setup-input" placeholder="Enter Room ID" />
            <button id="wp-join-btn" class="wp-setup-btn">Join Party</button>
        </div>
    `;
    document.body.appendChild(setupOverlay);

    document.getElementById('wp-join-btn').onclick = () => {
        username = document.getElementById('wp-username').value.trim();
        roomId = document.getElementById('wp-roomid').value.trim();

        if (username && roomId) {
            setupOverlay.remove();
            chrome.runtime.sendMessage({ 
                type: 'JOIN_ROOM', 
                payload: { roomId, username } 
            }, (response) => {
                console.log('Join room response:', response);
            });
            createChatUI();
        } else {
            alert('Please enter both username and room ID');
        }
    };
}

// Listen for messages from background script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === 'NEW_MESSAGE') {
        appendMessage(message.payload);
    } else if (message.type === 'NEW_REACTION') {
        showReactionBurst(message.payload.type);
    }
});

function createChatUI() {
    const overlay = document.createElement('div');
    overlay.id = 'watch-party-overlay';
    overlay.innerHTML = `
        <div class="wp-header" id="wp-header">
            <span class="wp-header-title">Room: ${roomId}</span>
            <div class="wp-header-controls">
                <button id="wp-toggle-btn">−</button>
            </div>
        </div>
        <div class="wp-chat-container" id="wp-chat-container">
            <div class="wp-messages" id="wp-messages"></div>
            <div class="wp-reactions">
                <button class="wp-reaction-btn" data-type="SIX">
                    <span class="wp-reaction-emoji">🔥</span>
                    <span class="wp-reaction-label">SIX</span>
                </button>
                <button class="wp-reaction-btn" data-type="OUT">
                    <span class="wp-reaction-emoji">😱</span>
                    <span class="wp-reaction-label">OUT</span>
                </button>
                <button class="wp-reaction-btn" data-type="NICE">
                    <span class="wp-reaction-emoji">👏</span>
                    <span class="wp-reaction-label">NICE</span>
                </button>
                <button class="wp-reaction-btn" data-type="MISS">
                    <span class="wp-reaction-emoji">💔</span>
                    <span class="wp-reaction-label">MISS</span>
                </button>
            </div>
            <div class="wp-input-area">
                <input type="text" id="wp-input" class="wp-input" placeholder="Type a message..." />
                <button id="wp-send-btn" class="wp-send-btn">Send</button>
            </div>
        </div>
    `;
    document.body.appendChild(overlay);

    // Event Listeners
    const input = document.getElementById('wp-input');
    const sendBtn = document.getElementById('wp-send-btn');
    const toggleBtn = document.getElementById('wp-toggle-btn');
    const header = document.getElementById('wp-header');

    sendBtn.onclick = sendMessage;
    input.onkeypress = (e) => { if (e.key === 'Enter') sendMessage(); };

    toggleBtn.onclick = (e) => {
        e.stopPropagation();
        overlay.classList.toggle('minimized');
        toggleBtn.innerText = overlay.classList.contains('minimized') ? '+' : '−';
    };

    header.onclick = () => {
        if (overlay.classList.contains('minimized')) {
            overlay.classList.remove('minimized');
            toggleBtn.innerText = '−';
        }
    };

    // Reaction buttons
    document.querySelectorAll('.wp-reaction-btn').forEach(btn => {
        btn.onclick = () => {
            const type = btn.getAttribute('data-type');
            chrome.runtime.sendMessage({ 
                type: 'SEND_REACTION', 
                payload: { type } 
            });
        };
    });
}

function sendMessage() {
    const input = document.getElementById('wp-input');
    const text = input.value.trim();
    if (text) {
        chrome.runtime.sendMessage({ 
            type: 'SEND_MESSAGE', 
            payload: { text } 
        });
        input.value = '';
    }
}


function appendMessage(data) {
    const container = document.getElementById('wp-messages');
    const msgEl = document.createElement('div');
    msgEl.className = 'wp-message';
    msgEl.innerHTML = `
        <div class="wp-msg-header">
            <span class="wp-msg-user">${data.username}</span>
            <span class="wp-msg-time">${data.timestamp}</span>
        </div>
        <div class="wp-msg-text">${data.text}</div>
    `;
    container.appendChild(msgEl);
    container.scrollTop = container.scrollHeight;
}

function showReactionBurst(type) {
    const emojis = {
        'SIX': '🔥',
        'OUT': '😱',
        'NICE': '👏',
        'MISS': '💔'
    };
    
    const burst = document.createElement('div');
    burst.className = 'wp-burst';
    burst.innerText = emojis[type] || '✨';
    
    // Random position
    burst.style.left = (Math.random() * 80 + 10) + '%';
    burst.style.top = '80%';
    
    document.body.appendChild(burst);
    
    setTimeout(() => burst.remove(), 1000);
}

// Start the app
init();
