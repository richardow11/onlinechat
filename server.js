const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const app = express();
const server = http.createServer(app);
const io = socketIo(server);

const PORT = process.env.PORT || 3000;

// 存储聊天室数据
const chatRooms = new Map();

// 中间件
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());

// 主页路由
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// 静态文件路由（在聊天室路由之前）
app.get('/test.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'test.html'));
});

// 聊天室路由 - 核心功能（放在最后，避免冲突）
app.get('/:roomId', (req, res) => {
    const roomId = req.params.roomId;
    
    // 排除一些特殊路径
    if (roomId === 'favicon.ico' || roomId === 'robots.txt' || roomId.startsWith('api/')) {
        return res.status(404).send('Not found');
    }
    
    // 如果房间不存在，创建新房间
    if (!chatRooms.has(roomId)) {
        chatRooms.set(roomId, {
            id: roomId,
            created: new Date(),
            users: new Set(),
            messages: []
        });
        console.log(`Created new chat room: ${roomId}`);
    }
    
    res.sendFile(path.join(__dirname, 'public', 'chat.html'));
});

// API路由 - 获取房间信息
app.get('/api/room/:roomId', (req, res) => {
    const roomId = req.params.roomId;
    const room = chatRooms.get(roomId);
    
    if (!room) {
        return res.status(404).json({ error: 'Room not found' });
    }
    
    res.json({
        id: room.id,
        created: room.created,
        userCount: room.users.size,
        messageCount: room.messages.length
    });
});

// WebSocket连接处理
io.on('connection', (socket) => {
    console.log('User connected:', socket.id);
    
    // 用户加入房间
    socket.on('join-room', (data) => {
        const { roomId, username } = data;
        
        if (!chatRooms.has(roomId)) {
            chatRooms.set(roomId, {
                id: roomId,
                created: new Date(),
                users: new Set(),
                messages: []
            });
        }
        
        const room = chatRooms.get(roomId);
        room.users.add(socket.id);
        
        socket.join(roomId);
        socket.roomId = roomId;
        socket.username = username;
        
        // 通知房间内其他用户
        socket.to(roomId).emit('user-joined', {
            username: username,
            userCount: room.users.size,
            socketId: socket.id
        });
        
        // 发送房间用户列表给新用户
        const roomUsers = Array.from(room.users).map(userSocketId => {
            const userSocket = io.sockets.sockets.get(userSocketId);
            return {
                username: userSocket ? userSocket.username : 'Unknown',
                socketId: userSocketId,
                status: 'online'
            };
        });
        socket.emit('room-users', roomUsers);
        
        // 发送历史消息给新用户
        socket.emit('room-history', room.messages);
        
        console.log(`${username} joined room ${roomId}`);
    });

    socket.on('webrtc-leave', ({ to }) => {
    // 告诉对方：我把你挂了，你也把本地 PC 关了吧
    socket.to(to).emit('webrtc-peer-left', { from: socket.id });
    });

    
    // 处理新消息
    socket.on('send-message', (data) => {
        const { message, username } = data;
        const roomId = socket.roomId;
        
        if (!roomId || !chatRooms.has(roomId)) {
            return;
        }
        
        const room = chatRooms.get(roomId);
        const messageData = {
            id: uuidv4(),
            username: username,
            message: message,
            timestamp: new Date(),
            socketId: socket.id
        };
        
        // 保存消息到房间历史
        room.messages.push(messageData);
        
        // 限制历史消息数量（保留最近100条）
        if (room.messages.length > 100) {
            room.messages = room.messages.slice(-100);
        }
        
        // 广播消息给房间内所有用户
        io.to(roomId).emit('new-message', messageData);
        
        console.log(`Message in ${roomId}: ${username}: ${message}`);
    });
    
    // 处理语音消息
    socket.on('send-voice-message', (data) => {
        const { audioData, username, duration } = data;
        const roomId = socket.roomId;
        
        if (!roomId || !chatRooms.has(roomId)) {
            return;
        }
        
        const room = chatRooms.get(roomId);
        const voiceMessageData = {
            id: uuidv4(),
            username: username,
            type: 'voice',
            audioData: audioData,
            duration: duration,
            timestamp: new Date(),
            socketId: socket.id
        };
        
        // 保存语音消息到房间历史
        room.messages.push(voiceMessageData);
        
        // 限制历史消息数量（保留最近100条）
        if (room.messages.length > 100) {
            room.messages = room.messages.slice(-100);
        }
        
        // 广播语音消息给房间内所有用户
        io.to(roomId).emit('new-voice-message', voiceMessageData);
        
        console.log(`Voice message in ${roomId}: ${username}`);
    });
    
    // 获取房间用户列表
    socket.on('get-room-users', () => {
        const roomId = socket.roomId;
        if (roomId && chatRooms.has(roomId)) {
            const room = chatRooms.get(roomId);
            const roomUsers = Array.from(room.users).map(userSocketId => {
                const userSocket = io.sockets.sockets.get(userSocketId);
                return {
                    username: userSocket ? userSocket.username : 'Unknown',
                    socketId: userSocketId,
                    status: 'online'
                };
            });
            socket.emit('room-users', roomUsers);
        }
    });
    
    // 1. 申请语音聊天时把“申请者 socket.id”一起带给对方
    socket.on('request-voice-chat', (data) => {
        socket.to(data.targetSocketId).emit('voice-chat-request', {
            username: data.username,
            requesterId: socket.id   // <-- 关键
        });
    });

    // 2. 接受方发回应答时把“接受者 socket.id”带回给申请者
    socket.on('accept-voice-chat', (data) => {
        // data 里自带 requesterId（申请者）
        socket.to(data.requesterId).emit('voice-chat-accepted', {
            username: data.username,
            from: socket.id          // <-- 关键
        });
        // 广播“语音已开始”可保留
        io.to(socket.roomId).emit('voice-chat-started', {
            participants: [data.username]
        });
    });
    // // 处理语音聊天申请
    // socket.on('request-voice-chat', (data) => {
    //     const roomId = socket.roomId;
    //     if (roomId && chatRooms.has(roomId)) {
    //         // 只向目标用户发送申请
    //         socket.to(data.targetSocketId).emit('voice-chat-request', {
    //             username: data.username,
    //             requesterId: socket.id
    //         });
    //     }
    // });
    
    // // 处理接受语音聊天申请
    // socket.on('accept-voice-chat', (data) => {
    //     const roomId = socket.roomId;
    //     if (roomId && chatRooms.has(roomId)) {
    //         // 通知申请者申请被接受
    //         socket.to(roomId).emit('voice-chat-accepted', {
    //             username: data.username,
    //             from : socket.id
    //         });
            
    //         // 通知房间内所有用户语音聊天开始
    //         io.to(roomId).emit('voice-chat-started', {
    //             participants: [data.username]
    //         });
    //     }
    // });
    
    // 处理拒绝语音聊天申请
    socket.on('reject-voice-chat', (data) => {
    // data.requesterId 就是申请者 socket.id
    socket.to(data.requesterId).emit('voice-chat-rejected', {
        username: data.username
    });
    });
    // socket.on('reject-voice-chat', (data) => {
    //     const roomId = socket.roomId;
    //     if (roomId && chatRooms.has(roomId)) {
    //         socket.to(roomId).emit('voice-chat-rejected', {
    //             username: data.username
    //         });
    //     }
    // });
    
    // 处理结束语音聊天
    socket.on('end-voice-chat', (data) => {
        const roomId = socket.roomId;
        if (roomId && chatRooms.has(roomId)) {
            io.to(roomId).emit('voice-chat-ended', {
                username: data.username
            });
        }
    });
    
    // 用户断开连接
    socket.on('disconnect', () => {
        const roomId = socket.roomId;
        
        if (roomId && chatRooms.has(roomId)) {
            const room = chatRooms.get(roomId);
            room.users.delete(socket.id);
            
            // 通知房间内其他用户
            socket.to(roomId).emit('user-left', {
                username: socket.username,
                userCount: room.users.size
            });
            
            // 如果房间为空，可以选择删除房间（这里保留房间以便重新加入）
            console.log(`${socket.username || 'User'} left room ${roomId}`);
        }
        
        console.log('User disconnected:', socket.id);
    });
    // ===== WebRTC 中继：只负责转发，不做任何媒体处理 =====
    socket.on('webrtc-offer',  ({ to, offer }) => socket.to(to).emit('webrtc-offer',  { offer, from: socket.id }));
    socket.on('webrtc-answer', ({ to, answer }) => socket.to(to).emit('webrtc-answer', { answer, from: socket.id }));
    socket.on('webrtc-ice',    ({ to, candidate }) => socket.to(to).emit('webrtc-ice', { candidate, from: socket.id }));
});

// 启动服务器
server.listen(PORT, () => {
    console.log(`RichardoAW server running on http://localhost:${PORT}`);
    console.log(`Try visiting: http://localhost:${PORT}/my-secret-chat`);
});
