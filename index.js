// index.js

const mineflayer = require('mineflayer')
const express = require('express')
const fs = require('fs'); 
const path = require('path');
const config = require('./config.js'); 

// --- LẤY GIÁ TRỊ TỪ CẤU HÌNH ---
const BOT_OPTIONS = config.connection;
const RECONNECT_DELAY = config.afk.reconnect_delay_ms;
const AFK_INTERVAL = config.afk.interval_ms;
const AUTO_CHAT_MESSAGE = config.chat.message;
const CHAT_INTERVAL = config.chat.interval_ms;

// --- BIẾN LƯU TRỮ LỊCH SỬ CHAT ---
const MAX_CHAT_MESSAGES = 20;
let chatHistory = []; 

let bot;
let afkInterval;
let chatInterval; 

// Hàm lưu chat
function addChatMessage(username, message, type = 'user') {
    const chatEntry = {
        username: username,
        message: message,
        timestamp: new Date().toLocaleTimeString('vi-VN'),
        type: type 
    };
    chatHistory.push(chatEntry);
    if (chatHistory.length > MAX_CHAT_MESSAGES) {
        chatHistory.shift(); 
    }
}

// --- HÀM TẠO VÀ KẾT NỐI BOT ---

function createBot() {
    console.log('=====================================');
    console.log(`🤖 Đang tạo bot với tên ${BOT_OPTIONS.username} và thử kết nối...`);

    if (bot) {
        bot.removeAllListeners();
    }

    bot = mineflayer.createBot(BOT_OPTIONS);

    // --- XỬ LÝ SỰ KIỆN KẾT NỐI VÀ LỖI ---
    bot.on('login', () => {
        const msg = `Bot ${bot.username} đã đăng nhập thành công vào server!`;
        console.log(`✅ ${msg}`);
        addChatMessage('System', msg, 'system'); 
        startAFK();
        if (config.chat.auto_chat_enabled) {
            startAutoChat();
        }
    });

    bot.on('kicked', (reason) => {
        const msg = `Bot bị đá khỏi server. Lý do: ${reason}`;
        console.error(`❌ ${msg}`);
        addChatMessage('System', msg, 'system');
    });

    bot.on('error', (err) => {
        const msg = `Lỗi Bot: ${err.message}`;
        console.error(`❌ ${msg}`);
        addChatMessage('System', msg, 'system');
    });

    // --- LOGIC TỰ ĐỘNG KẾT NỐI LẠI (RECONNECT) ---
    bot.on('end', (reason) => {
        const msg = `Mất kết nối. Lý do: ${reason}.`;
        console.log(`\n⚠️ ${msg}`);
        addChatMessage('System', msg, 'system');

        stopAFK();
        stopAutoChat(); 

        if (bot !== null) { 
            const retryMsg = `Đang thử kết nối lại sau ${RECONNECT_DELAY / 1000} giây...`;
            console.log(retryMsg);
            addChatMessage('System', retryMsg, 'system');
            setTimeout(createBot, RECONNECT_DELAY);
        } else {
            console.log(`Bot đã tạm dừng thủ công. Không kết nối lại.`);
        }
    });

    // Sự kiện bot di chuyển hoặc cập nhật vật lý, dùng để kích hoạt cập nhật trạng thái
    bot.on('move', () => {
        // Sự kiện này giúp tọa độ được cập nhật
    });

    // --- BỔ SUNG SỰ KIỆN LẮNG NGHE CHỈ SỐ (STATS LISTENERS) ---
    bot.on('health', () => {
        console.log(`[Stats Update]: Máu: ${bot.health.toFixed(1)}`);
    });

    bot.on('food', () => {
        console.log(`[Stats Update]: Đói: ${bot.food}`);
    });
    // -----------------------------------------------------------

    // --- LOGIC THEO DÕI CHAT (LƯU VÀO HISTORY) ---
    bot.on('chat', (username, message) => {
        if (username === bot.username) {
            console.log(`[💬 Bot tự chat]: ${message}`);
            addChatMessage('afkfarm', message, 'bot');
            return;
        }

        console.log(`[💬 ${username}]: ${message}`);
        addChatMessage(username, message, 'user');

        if (message.toLowerCase() === 'afkfarm ping') {
            bot.chat('pong!');
        }
    });
}

// --- LOGIC AFK, CHAT, CONTROL ---

function startAFK() {
    afkInterval = setInterval(() => {
        if (bot && bot.entity && bot.physicsEnabled) { 
            bot.setControlState('jump', true);
            setTimeout(() => bot.setControlState('jump', false), 100);
            bot.look(Math.random() * 2 * Math.PI, 0, true);
            console.log('🤖 Hành động AFK: Nhảy và lắc đầu!');
        }
    }, AFK_INTERVAL); 
}

function stopAFK() {
    if (afkInterval) {
        clearInterval(afkInterval);
        afkInterval = null;
    }
}

function startAutoChat() {
    chatInterval = setInterval(() => {
        if (bot && bot.entity) { 
            bot.chat(AUTO_CHAT_MESSAGE);
        }
    }, CHAT_INTERVAL); 
}

function stopAutoChat() {
    if (chatInterval) {
        clearInterval(chatInterval);
        chatInterval = null;
    }
}

const RECONNECT_DELAY_WEB = 2000; 

function restartBot() {
    console.log('\n--- NHẬN LỆNH: KHỞI ĐỘNG LẠI BOT ---');
    addChatMessage('System', 'Nhận lệnh khởi động lại Bot từ Web.', 'system');
    bot = null; 
    stopAFK();
    stopAutoChat();
    setTimeout(createBot, RECONNECT_DELAY_WEB);
}

function pauseBot() {
    console.log('\n--- NHẬN LỆNH: TẠM DỪNG BOT ---');
    addChatMessage('System', 'Nhận lệnh tạm dừng Bot từ Web.', 'system');
    if (bot) {
        stopAFK();
        stopAutoChat();
        bot.end('Thực hiện tạm dừng theo yêu cầu Web.');
    }
    bot = null; 
}


// --- REPLIT WEB CONTROL SERVER ---
const app = express();
const PORT = 3000; 

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Lấy trạng thái bot hiện tại VÀ dữ liệu chi tiết
function getBotData() {
    let statusText = '';
    let health = 'N/A';
    let food = 'N/A';
    let position = 'N/A';
    let ping = 'N/A'; 
    let fps = 'N/A';  

    if (bot && bot.entity) {
        statusText = `✅ Đang chạy: ${bot.username}`;

        // Dữ liệu Máu, Đói, Tọa độ (Đã hoạt động tốt)
        health = bot.health ? bot.health.toFixed(1) : 'N/A'; 
        food = bot.food !== undefined ? bot.food : 'N/A';               

        if (bot.entity.position) {
            const pos = bot.entity.position;
            position = `X: ${pos.x.toFixed(2)} | Y: ${pos.y.toFixed(2)} | Z: ${pos.z.toFixed(2)}`;
        }

        // CẢI THIỆN XỬ LÝ PING
        // Ping thường cập nhật sau khi nhận gói Keep-Alive.
        if (bot.latency !== undefined && bot.latency !== 0) {
             ping = `${bot.latency} ms`;
        }

        // CẢI THIỆN XỬ LÝ FPS
        // Kiểm tra bot.physics và hàm getFPS có tồn tại không
        if (bot.physics && typeof bot.physics.getFPS === 'function') {
            const currentFPS = bot.physics.getFPS();
            // Đảm bảo FPS không phải là 0 hoặc NaN
            if (!isNaN(currentFPS) && currentFPS > 0) {
                fps = currentFPS.toFixed(1);
            }
        }

    } else if (bot === null) {
        statusText = '⏸️ Đã tạm dừng';
    } else {
        statusText = '🔄 Đang kết nối lại...';
    }

    // Trả về đối tượng chứa tất cả thông tin
    return {
        status: statusText,
        health: health,
        food: food,
        position: position,
        ping: ping,     
        fps: fps        
    };
}


// 1. Endpoint API: Trả về lịch sử chat
app.get('/chat-history', (req, res) => {
    res.json(chatHistory);
});

// 2. Endpoint API: Trả về trạng thái VÀ chỉ số
app.get('/status', (req, res) => {
    res.json(getBotData());
});

// 3. Giao diện Web chính (đọc từ file)
app.get('/', (req, res) => {
    const htmlPath = path.join(__dirname, 'web-interface.html');
    fs.readFile(htmlPath, 'utf8', (err, html) => {
        if (err) {
            console.error("Lỗi đọc file HTML:", err);
            return res.status(500).send("Lỗi tải giao diện Web. Đảm bảo file web-interface.html tồn tại.");
        }
        res.send(html);
    });
});

// 4. Endpoint xử lý lệnh POST
app.post('/command', (req, res) => {
    const { command, message } = req.body;

    switch (command) {
        case 'restart':
            restartBot();
            break;
        case 'pause':
            pauseBot();
            break;
        case 'chat':
            if (bot && bot.entity) {
                bot.chat(message);
                console.log(`💬 Lệnh Chat Web: ${message}`);
            } else {
                return res.json({ status: 'Bot chưa kết nối, không thể chat.' });
            }
            break;
        default:
            return res.status(400).json({ status: 'Lệnh không hợp lệ.' });
    }

    res.json({ status: `${command} thành công.` });
});


// Khởi động Web Server
app.listen(PORT, () => {
    console.log(`🌐 Web Control Panel đang chạy tại http://localhost:${PORT}`);
    createBot(); // Bắt đầu bot khi server web khởi động
});