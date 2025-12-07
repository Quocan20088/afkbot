// config.js

const BOT_CONFIG = {
    // --- THÔNG TIN KẾT NỐI SERVER VÀ TÀI KHOẢN ---
    connection: {
        host: '9A10fixlag.aternos.me', // Địa chỉ IP/Domain của server
        port: 39128,                   // Cổng (port) của server
        username: 'afkfarmv5',           // Tên bot của bạn
        version: '1.20.1',             // ⚠️ THAY THẾ bằng phiên bản Minecraft CHÍNH XÁC của server
        // Nếu dùng tài khoản trả phí (Premium Account) và cần đăng nhập:
        // password: 'mat_khau_cua_ban' 
    },

    // --- CẤU HÌNH AFK (CHỐNG KICK VÀ RECONNECT) ---
    afk: {
        interval_ms: 60000, // Tần suất bot thực hiện hành động AFK (60 giây)
        reconnect_delay_ms: 5000 // Thời gian chờ trước khi bot reconnect (5 giây)
    },

    // --- CẤU HÌNH TỰ ĐỘNG CHAT ---
    chat: {
        auto_chat_enabled: true,          // Bật/Tắt tính năng tự chat
        interval_ms: 300000,              // Tần suất tự chat (5 phút = 300000 ms)
        message: 'afk đỉnh nhất VN'       // Nội dung tin nhắn
    }
};

// Xuất cấu hình để index.js có thể sử dụng
module.exports = BOT_CONFIG;