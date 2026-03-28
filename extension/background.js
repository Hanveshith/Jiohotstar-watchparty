// JioHotstar Watch Party Background Script (Service Worker)
importScripts('socket.io.min.js');

// Try multiple URLs to find the active backend
const BACKEND_URLS = [
    'http://localhost:3000',
    'https://ais-dev-vyvipzgmrkl4likvhdohj5-331684038101.asia-east1.run.app',
    'https://ais-pre-vyvipzgmrkl4likvhdohj5-331684038101.asia-east1.run.app'
];

let socket = null;
let currentRoom = null;
let currentUsername = null;

console.log('Background Service Worker Initialized');

async function testReachability(url) {
    try {
        console.log(`Testing reachability for ${url}/health...`);
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 3000);
        
        const resp = await fetch(`${url}/health`, { 
            signal: controller.signal,
            cache: 'no-store'
        });
        clearTimeout(timeoutId);
        
        if (resp.ok) {
            const data = await resp.json();
            console.log(`Reachability test for ${url}:`, data);
            return data.service === 'jio-hotstar-party';
        }
        return false;
    } catch (e) {
        console.error(`Reachability test failed for ${url}:`, e);
        return false;
    }
}

async function connectToSocket(roomId, username, tabId) {
    currentRoom = roomId;
    currentUsername = username;

    if (socket) {
        socket.disconnect();
    }

    // Find the first reachable URL that identifies as our service
    let targetUrl = null;
    for (const url of BACKEND_URLS) {
        if (await testReachability(url)) {
            targetUrl = url;
            break;
        }
    }

    if (!targetUrl) {
        console.warn('No verified backend found, falling back to Dev URL');
        targetUrl = BACKEND_URLS[1]; 
    }

    console.log('Connecting to socket at:', targetUrl);
    
    socket = io(targetUrl, {
        transports: ['websocket'],
        withCredentials: false,
        forceNew: true,
        reconnection: true,
        reconnectionAttempts: 5,
        reconnectionDelay: 2000,
        timeout: 10000
    });

    socket.on('connect', () => {
        console.log('Socket connected successfully! ID:', socket.id);
        socket.emit('joinRoom', { roomId, username });
    });

    socket.on('connect_error', (error) => {
        console.error('Socket connection error details:', error);
        // If websocket fails, it will automatically try polling if not restricted
    });

    socket.on('message', (data) => {
        console.log('Message received from server:', data);
        chrome.tabs.sendMessage(tabId, { type: 'NEW_MESSAGE', payload: data }).catch(err => {
            console.warn('Could not send message to tab (tab might be closed):', err);
        });
    });

    socket.on('reaction', (data) => {
        console.log('Reaction received from server:', data);
        chrome.tabs.sendMessage(tabId, { type: 'NEW_REACTION', payload: data }).catch(err => {
            console.warn('Could not send reaction to tab:', err);
        });
    });

    socket.on('disconnect', (reason) => {
        console.log('Socket disconnected:', reason);
    });
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    console.log('Message received in background:', message);

    if (message.type === 'JOIN_ROOM') {
        const { roomId, username } = message.payload;
        connectToSocket(roomId, username, sender.tab.id);
        sendResponse({ status: 'connecting' });
    } else if (message.type === 'SEND_MESSAGE') {
        if (socket && socket.connected) {
            socket.emit('message', { 
                roomId: currentRoom, 
                username: currentUsername, 
                text: message.payload.text 
            });
            sendResponse({ status: 'sent' });
        } else {
            sendResponse({ status: 'error', message: 'Socket not connected' });
        }
    } else if (message.type === 'SEND_REACTION') {
        if (socket && socket.connected) {
            socket.emit('reaction', { 
                roomId: currentRoom, 
                username: currentUsername, 
                type: message.payload.type 
            });
            sendResponse({ status: 'sent' });
        } else {
            sendResponse({ status: 'error', message: 'Socket not connected' });
        }
    }
    return true;
});
