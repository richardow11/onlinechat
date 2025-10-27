/******************************************************************
 * 麦克风权限工具（最终版）
 * 1. 第一次正常弹窗申请
 * 2. 用户拒绝后 → 给出“点小锁”图文指引 + 复制链接 + 刷新按钮
 * 3. 不再二次调用 getUserMedia（避免无效报错）
 ******************************************************************/
const MicPermission = (function () {
  let state = 'unknown';                       // unknown / granted / denied
  let alreadyShown = false;                   // 指引只弹一次

  async function _ask() {
    try {
      const temp = await navigator.mediaDevices.getUserMedia({ audio: true });
      temp.getTracks().forEach(t => t.stop());
      state = 'granted';
      return true;
    } catch (e) {
      state = (e.name === 'NotAllowedError' || e.name === 'PermissionDeniedError')
        ? 'denied'
        : 'error';
      return false;
    }
  }

  async function request() {
    if (state === 'granted') return true;
    if (state === 'denied') {
      _showGuide();
      return false;
    }
    const ok = await _ask();
    if (!ok) _showGuide();
    return ok;
  }

  function _showGuide() {
    if (alreadyShown) return;
    alreadyShown = true;

    const div = document.createElement('div');
    div.id = 'mic-guide';
    div.innerHTML = `
      <div style="position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:9999;display:flex;align-items:center;justify-content:center">
        <div style="background:#fff;border-radius:8px;padding:24px 28px;max-width:420px;line-height:1.6;font-size:15px;color:#333">
          <h3 style="margin:0 0 12px">麦克风权限被拒绝</h3>
          <p>请手动开启权限，否则语音功能无法使用：</p>
          <ol>
            <li>点击地址栏左侧的 🔒 或 📄 图标</li>
            <li>找到 <strong>“麦克风”</strong> → 改为 <strong>“允许”</strong></li>
            <li>返回本页 <strong>刷新</strong></li>
          </ol>
          <div style="margin-top:16px;text-align:right">
            <button id="copyAndReload" style="margin-right:8px;background:#007bff;color:#fff;border:none;padding:6px 14px;border-radius:4px;cursor:pointer">复制链接并刷新</button>
            <button id="justReload" style="background:#6c757d;color:#fff;border:none;padding:6px 14px;border-radius:4px;cursor:pointer">直接刷新</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(div);

    document.getElementById('copyAndReload').onclick = () => {
      navigator.clipboard.writeText(location.href).then(() => {
        location.reload();
      });
    };
    document.getElementById('justReload').onclick = () => location.reload();
  }

  return { requestMicPermission: request };
})();
// 聊天室JavaScript功能
class ChatRoom {
    constructor() {
        this.remoteSocketId = null;   // 新增
        this.socket = null;
        this.username = '';
        this.roomId = '';
        this.isConnected = false;
        this.typingTimeout = null;
        
        // 语音功能相关
        this.mediaRecorder = null;
        this.audioChunks = [];
        this.isRecording = false;
        this.voiceChatActive = false;
        this.audioContext = null;
        this.voiceChatStream = null;
        this.peers = new Map();          // socketId -> {pc, stream}
        this.pendingCandidates = new Map(); // socketId -> []
        this.pendingCandidates = [];
        this.remoteDescSet = false;
        // 表情包数据
        this.emojiData = {
            smileys: ['😀', '😃', '😄', '😁', '😆', '😅', '🤣', '😂', '🙂', '🙃', '😉', '😊', '😇', '🥰', '😍', '🤩', '😘', '😗', '😚', '😙', '😋', '😛', '😜', '🤪', '😝', '🤑', '🤗', '🤭', '🤫', '🤔', '🤐', '🤨', '😐', '😑', '😶', '😏', '😒', '🙄', '😬', '🤥', '😔', '😪', '🤤', '😴', '😷', '🤒', '🤕', '🤢', '🤮', '🤧', '🥵', '🥶', '🥴', '😵', '🤯', '🤠', '🥳', '😎', '🤓', '🧐'],
            people: ['👶', '🧒', '👦', '👧', '🧑', '👨', '👩', '🧓', '👴', '👵', '👱', '👱‍♀️', '👱‍♂️', '🧔', '👨‍🦰', '👩‍🦰', '👨‍🦱', '👩‍🦱', '👨‍🦳', '👩‍🦳', '👨‍🦲', '👩‍🦲', '👨‍⚕️', '👩‍⚕️', '👨‍🎓', '👩‍🎓', '👨‍🏫', '👩‍🏫', '👨‍⚖️', '👩‍⚖️', '👨‍🌾', '👩‍🌾', '👨‍🍳', '👩‍🍳', '👨‍🔧', '👩‍🔧', '👨‍🏭', '👩‍🏭', '👨‍💼', '👩‍💼', '👨‍🔬', '👩‍🔬', '👨‍💻', '👩‍💻', '👨‍🎤', '👩‍🎤', '👨‍🎨', '👩‍🎨', '👨‍✈️', '👩‍✈️', '👨‍🚀', '👩‍🚀', '👨‍🚒', '👩‍🚒', '👮', '👮‍♀️', '👮‍♂️', '🕵️', '🕵️‍♀️', '🕵️‍♂️', '💂', '💂‍♀️', '💂‍♂️', '👷', '👷‍♀️', '👷‍♂️'],
            animals: ['🐶', '🐱', '🐭', '🐹', '🐰', '🦊', '🐻', '🐼', '🐨', '🐯', '🦁', '🐮', '🐷', '🐸', '🐵', '🙈', '🙉', '🙊', '🐒', '🐔', '🐧', '🐦', '🐤', '🐣', '🐥', '🦆', '🦅', '🦉', '🦇', '🐺', '🐗', '🐴', '🦄', '🐝', '🐛', '🦋', '🐌', '🐞', '🐜', '🦟', '🦗', '🕷️', '🕸️', '🦂', '🐢', '🐍', '🦎', '🦖', '🦕', '🐙', '🦑', '🦐', '🦞', '🦀', '🐡', '🐠', '🐟', '🐬', '🐳', '🐋', '🦈', '🐊', '🐅', '🐆', '🦓', '🦍', '🐘', '🦏', '🦛', '🐪', '🐫', '🦙', '🦒', '🐃', '🐂', '🐄', '🐎', '🐖', '🐏', '🐑', '🦌', '🐕', '🐩', '🦮', '🐕‍🦺', '🐈', '🐓', '🦃', '🦚', '🦜', '🦢', '🦩', '🕊️', '🐇', '🦝', '🦨', '🦡', '🦦', '🦥', '🐁', '🐀', '🐿️'],
            food: ['🍎', '🍊', '🍋', '🍌', '🍉', '🍇', '🍓', '🍈', '🍒', '🍑', '🥭', '🍍', '🥥', '🥝', '🍅', '🍆', '🥑', '🥦', '🥬', '🥒', '🌶️', '🫑', '🌽', '🥕', '🫒', '🧄', '🧅', '🥔', '🍠', '🥐', '🥖', '🍞', '🥨', '🥯', '🧀', '🥚', '🍳', '🧈', '🥞', '🧇', '🥓', '🥩', '🍗', '🍖', '🦴', '🌭', '🍔', '🍟', '🍕', '🫓', '🥙', '🌮', '🌯', '🫔', '🥗', '🥘', '🫕', '🥫', '🍝', '🍜', '🍲', '🍛', '🍣', '🍱', '🥟', '🦪', '🍤', '🍙', '🍚', '🍘', '🍥', '🥠', '🥮', '🍢', '🍡', '🍧', '🍨', '🍦', '🥧', '🧁', '🍰', '🎂', '🍮', '🍭', '🍬', '🍫', '🍿', '🍩', '🍪', '🌰', '🥜', '🍯'],
            activities: ['⚽', '🏀', '🏈', '⚾', '🥎', '🎾', '🏐', '🏉', '🎱', '🪀', '🏓', '🏸', '🏒', '🏑', '🥍', '🏏', '🪃', '🎣', '🤿', '🥊', '🥋', '🎽', '🛹', '🛷', '⛸️', '🥌', '🎿', '⛷️', '🏂', '🪂', '🏋️', '🏋️‍♀️', '🏋️‍♂️', '🤼', '🤼‍♀️', '🤼‍♂️', '🤸', '🤸‍♀️', '🤸‍♂️', '⛹️', '⛹️‍♀️', '⛹️‍♂️', '🤺', '🤾', '🤾‍♀️', '🤾‍♂️', '🏌️', '🏌️‍♀️', '🏌️‍♂️', '🏇', '🧘', '🧘‍♀️', '🧘‍♂️', '🏄', '🏄‍♀️', '🏄‍♂️', '🏊', '🏊‍♀️', '🏊‍♂️', '🤽', '🤽‍♀️', '🤽‍♂️', '🚣', '🚣‍♀️', '🚣‍♂️', '🧗', '🧗‍♀️', '🧗‍♂️', '🚵', '🚵‍♀️', '🚵‍♂️', '🚴', '🚴‍♀️', '🚴‍♂️', '🏆', '🥇', '🥈', '🥉', '🏅', '🎖️', '🏵️', '🎗️', '🎫', '🎟️', '🎪', '🤹', '🤹‍♀️', '🤹‍♂️', '🎭', '🩰', '🎨', '🎬', '🎤', '🎧', '🎼', '🎹', '🥁', '🪘', '🎷', '🎺', '🎸', '🪕', '🎻', '🎲', '♠️', '♥️', '♦️', '♣️', '🃏', '🀄', '🎴', '🎯', '🎳'],
            objects: ['📱', '📲', '☎️', '📞', '📟', '📠', '🔋', '🔌', '💻', '🖥️', '🖨️', '⌨️', '🖱️', '🖲️', '💽', '💾', '💿', '📀', '🧮', '🎥', '📷', '📸', '📹', '🎬', '📺', '📻', '🎙️', '🎚️', '🎛️', '🧭', '⏱️', '⏲️', '⏰', '🕰️', '⌛', '⏳', '📡', '🔋', '🔌', '💡', '🔦', '🕯️', '🪔', '🧯', '🛢️', '💸', '💵', '💴', '💶', '💷', '🪙', '💰', '💳', '💎', '⚖️', '🧰', '🔧', '🔨', '⚒️', '🛠️', '⛏️', '🪓', '🪚', '🔩', '⚙️', '🪤', '🧱', '⛓️', '🧲', '🔫', '💣', '🧨', '🪓', '🔪', '🗡️', '⚔️', '🛡️', '🚬', '⚰️', '🪦', '⚱️', '🏺', '🔮', '📿', '🧿', '💈', '⚗️', '🔭', '🔬', '🕳️', '🩹', '🩺', '💊', '💉', '🩸', '🧬', '🦠', '🧫', '🧪', '🌡️', '🧹', '🧺', '🧻', '🚽', '🚰', '🚿', '🛁', '🛀', '🧴', '🧷', '🧸', '🧵', '🧶', '🪡', '🪢', '🧽', '🧼', '🪥', '🪒', '🧴', '🧷', '🧸', '🧵', '🧶', '🪡', '🪢', '🧽', '🧼', '🪥', '🪒']
        };
        
        this.init();
    }
    
    init() {
        this.roomId = this.getRoomIdFromUrl();
        this.setupEventListeners();
        this.showUsernameModal();
    }
    
    getRoomIdFromUrl() {
        const path = window.location.pathname;
        return path.substring(1); // 移除开头的 '/'
    }
    
    setupEventListeners() {
        // 用户名模态框
        const usernameInput = document.getElementById('usernameInput');
        const joinBtn = document.getElementById('joinBtn');
        
        joinBtn.addEventListener('click', () => this.joinRoom());
        usernameInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.joinRoom();
        });
        
        // 消息发送
        const messageInput = document.getElementById('messageInput');
        const sendBtn = document.getElementById('sendBtn');
        
        sendBtn.addEventListener('click', () => this.sendMessage());
        messageInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this.sendMessage();
            }
        });
        
        // 输入状态
        messageInput.addEventListener('input', () => this.handleTyping());
        
        // 房间操作
        document.getElementById('copyUrlBtn').addEventListener('click', () => this.copyUrl());
        document.getElementById('shareBtn').addEventListener('click', () => this.shareRoom());
        
        // 表情包功能
        document.getElementById('emojiBtn').addEventListener('click', () => this.toggleEmojiPicker());
        this.setupEmojiPicker();
        
        // 语音输入功能
        document.getElementById('voiceInputBtn').addEventListener('click', () => this.toggleVoiceInput());
        document.getElementById('stopVoiceInput').addEventListener('click', () => this.stopVoiceInput());
        
        // 语音聊天功能
        // document.getElementById('voiceChatBtn').addEventListener('click', () => this.toggleVoiceChat());
        document.getElementById('voiceChatBtn').addEventListener('click', () => this.toggleVoiceChat());
        document.getElementById('closeVoiceChatModal').addEventListener('click', () => this.closeVoiceChatModal());
        document.getElementById('loadUserList').addEventListener('click', () => this.loadUserList());
        document.getElementById('requestVoiceChat').addEventListener('click', () => this.requestVoiceChat());
        document.getElementById('stopVoiceChat').addEventListener('click', () => this.stopVoiceChat());
        document.getElementById('acceptVoiceChat').addEventListener('click', () => this.acceptVoiceChat());
        document.getElementById('rejectVoiceChat').addEventListener('click', () => this.rejectVoiceChat());
        // ================== WebRTC 信令事件 ==================
        // this.socket.on('webrtc-offer', async ({offer, from}) => {
        //     await this.handleReceiveOffer(offer, from);
        // });

        // this.socket.on('webrtc-answer', async ({answer, from}) => {
        //     await this.handleReceiveAnswer(answer, from);
        // });

        // this.socket.on('webrtc-ice', async ({candidate, from}) => {
        //     if (this.pc && this.pc.connectionState !== 'closed') {
        //         await this.pc.addIceCandidate(candidate);
        //     }
        // });
        // 用户选择功能
        this.selectedUser = null;
        this.roomUsers = new Map();
        
        // 页面关闭时断开连接
                window.addEventListener('beforeunload', () => {
            if (this.voiceChatActive) {
                for (const id of this.peers.keys()) {
                    this.socket.emit('webrtc-leave', {to: id});
                }
            }
            if (this.socket) this.socket.disconnect();
        });
        // window.addEventListener('beforeunload', () => {
        //     if (this.socket) {
        //         this.socket.disconnect();
        //     }
        // });
    }
    // 被叫：收到 Offer → 回 Answer
    async handleReceiveOffer(offer, from) {
        console.error("handleReceiveOffer:",offer,from)
        const ok = await MicPermission.requestMicPermission();
        if (!ok) return;

        this.remoteSocketId = from;

        this.pc = new RTCPeerConnection({
            iceServers: [{urls: 'stun:stun.l.google.com:19302'}]
        });

        this.voiceChatStream = await navigator.mediaDevices.getUserMedia({
            audio: {echoCancellation: true, noiseSuppression: true}
        });
        this.voiceChatStream.getTracks().forEach(trk =>
            this.pc.addTrack(trk, this.voiceChatStream)
        );

        this.pc.ontrack = e => {
            
            console.warn('🎧 收到远端轨', e.streams[0]);
            const audio = new Audio();
            audio.srcObject = e.streams[0];
            audio.autoplay = true;
            audio.play()
                .then(() => console.warn('✅ 远端音频播放成功'))
                .catch(err => console.warn('❌ 远端音频播放被拦截', err));
        };

        this.pc.onicecandidate = e => {
            if (e.candidate) {
                this.socket.emit('webrtc-ice', {
                    to: this.remoteSocketId,
                    candidate: e.candidate
                });
            }
        };

        await this.pc.setRemoteDescription(offer);
        this.remoteDescSet = true;
        // 2. 把缓存的 ICE 全部添加
        for (const candidate of this.pendingCandidates) {
            try {
                await this.pc.addIceCandidate(candidate);
            } catch (e) {
                console.warn('添加缓存 ICE 失败', e);
            }
        }
        this.pendingCandidates = [];
        const answer = await this.pc.createAnswer();
        await this.pc.setLocalDescription(answer);
        this.socket.emit('webrtc-answer', {to: this.remoteSocketId, answer});

        this.showVoiceChatIndicator();
        this.showNotification('已建立连接，请说话！', 'success');
    }

    // 主叫：收到 Answer
    async handleReceiveAnswer(answer, from) {
        console.error("handleReceiveAnswer:",answer)
        if (!this.pc) return;
        await this.pc.setRemoteDescription(answer);
    }
    showUsernameModal() {
        console.error("showUsernameModal:")
        const modal = document.getElementById('usernameModal');
        modal.style.display = 'flex';
        
        const usernameInput = document.getElementById('usernameInput');
        usernameInput.focus();
        
        // 生成随机用户名建议
        const suggestions = ['神秘用户', '匿名用户', '访客', '新朋友', '聊天者'];
        const randomSuggestion = suggestions[Math.floor(Math.random() * suggestions.length)];
        usernameInput.placeholder = `例如: ${randomSuggestion}`;
    }
    
    joinRoom() {
        const usernameInput = document.getElementById('usernameInput');
        const username = usernameInput.value.trim();
        
        if (!username) {
            this.showNotification('请输入你的昵称', 'error');
            return;
        }
        
        if (username.length > 20) {
            this.showNotification('昵称不能超过20个字符', 'error');
            return;
        }
        
        this.username = username;
        this.connectToRoom();
    }
    
    connectToRoom() {
        console.error("connectToRoom")
        this.socket = io();
        
        this.socket.on('connect', () => {
            this.isConnected = true;
            this.socket.emit('join-room', {
                roomId: this.roomId,
                username: this.username
            });
            
            // 隐藏用户名模态框
            document.getElementById('usernameModal').style.display = 'none';
            
            // 更新页面标题
            document.getElementById('roomId').textContent = this.roomId;
            document.title = `${this.roomId} - RichardoAW`;
            
            this.showNotification('已连接到聊天室', 'success');
        });
        // ================== WebRTC 信令事件（双方共用） ==================
        // this.socket.on('webrtc-offer', async ({offer, from}) => {
        //     await this.handleReceiveOffer(offer, from);
        // });

        // this.socket.on('webrtc-answer', async ({answer}) => {
        //     if (this.pc) await this.pc.setRemoteDescription(answer);
        // });

        // this.socket.on('webrtc-ice', async ({candidate}) => {
        //     if (!this.pc) return;
        //     if (!this.remoteDescSet) {
        //         this.pendingCandidates.push(candidate);
        //         return;
        //     }
        //     try {
        //         await this.pc.addIceCandidate(candidate);
        //     } catch (e) {
        //         console.warn('忽略冗余/过期 ICE', e);
        //     }
        // });
                // ================== WebRTC 多人语音信令 ==================
        this.socket.on('webrtc-offer', async ({offer, from}) => {
            const ok = await MicPermission.requestMicPermission();
            if (!ok) return;
            if (!this.voiceChatStream) {
                this.voiceChatStream = await navigator.mediaDevices.getUserMedia({
                    audio: {echoCancellation: true, noiseSuppression: true}
                });
            }
            await this.addPeer(from, this.voiceChatStream, false);
            const pc = this.peers.get(from).pc;
            await pc.setRemoteDescription(offer);
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            this.socket.emit('webrtc-answer', {to: from, answer});
        });

        this.socket.on('webrtc-answer', async ({answer, from}) => {
            const peer = this.peers.get(from);
            if (peer) await peer.pc.setRemoteDescription(answer);
        });

        this.socket.on('webrtc-ice', async ({candidate, from}) => {
            const peer = this.peers.get(from);
            if (peer) await peer.pc.addIceCandidate(candidate);
        });

        this.socket.on('webrtc-peer-left', ({from}) => {
            this.removePeer(from);
        });
        // 收到对端 Answer
        this.socket.on('webrtc-answer', async ({answer, from}) => {
        await this.pc.setRemoteDescription(answer);
        this.remoteSocketId = from;            // 记下对端，ICE 要用
        });

        // 收到 ICE 候选
        this.socket.on('webrtc-ice', async ({candidate}) => {
            if (!this.pc) return;
            if (!this.remoteDescSet) {
                this.pendingCandidates.push(candidate);
                return;
            }
            try {
                await this.pc.addIceCandidate(candidate);
            } catch (e) {
                console.warn('忽略冗余/过期 ICE', e);
            }
        });

        this.socket.on('webrtc-answer', async ({answer}) => {
            await this.pc.setRemoteDescription(answer);
        });

        // 收到 ICE 候选
        this.socket.on('webrtc-ice', async ({candidate}) => {
            if (!this.pc) return;
            if (!this.remoteDescSet) {
                this.pendingCandidates.push(candidate);
                return;
            }
            try {
                await this.pc.addIceCandidate(candidate);
            } catch (e) {
                console.warn('忽略冗余/过期 ICE', e);
            }
        });
        this.socket.on('user-joined', (data) => {
            this.updateUserCount(data.userCount);
            this.addSystemMessage(`${data.username} 加入了聊天室`);
            this.addUserToList(data.username, data.socketId);
        });
        
        this.socket.on('user-left', (data) => {
            this.updateUserCount(data.userCount);
            this.addSystemMessage(`${data.username} 离开了聊天室`);
            this.removeUserFromList(data.username);
        });
        
        this.socket.on('room-users', (users) => {
            this.updateUserList(users);
        });
        
        this.socket.on('new-message', (message) => {
            this.addMessage(message);
        });
        
        this.socket.on('room-history', (messages) => {
            messages.forEach(message => {
                if (message.type === 'voice') {
                    this.addVoiceMessage(message);
                } else {
                    this.addMessage(message);
                }
            });
        });
        
        this.socket.on('new-voice-message', (message) => {
            this.addVoiceMessage(message);
        });
        
        this.socket.on('user-started-voice-chat', (data) => {
            this.addSystemMessage(`${data.username} 开始了语音聊天`);
        });
        
        this.socket.on('user-stopped-voice-chat', (data) => {
            this.addSystemMessage(`${data.username} 停止了语音聊天`);
        });
        
        // 语音聊天申请相关事件
        this.socket.on('voice-chat-request', (data) => {
            this.showVoiceChatRequest(data);
        });
        
        this.socket.on('voice-chat-accepted', (data) => {
            this.handleVoiceChatAccepted(data);
        });
        
        this.socket.on('voice-chat-rejected', (data) => {
            this.handleVoiceChatRejected(data);
        });
        
        this.socket.on('voice-chat-started', (data) => {
            this.handleVoiceChatStarted(data);
        });
        
        this.socket.on('voice-chat-ended', (data) => {
            this.handleVoiceChatEnded(data);
        });
        
        this.socket.on('disconnect', () => {
            this.isConnected = false;
            this.showNotification('连接已断开，正在重连...', 'warning');
        });
        
        this.socket.on('connect_error', () => {
            this.showNotification('连接失败，请检查网络', 'error');
        });
    }
    async startWebRTCAsCaller(remoteSocketId) {
        const ok = await MicPermission.requestMicPermission();
        if (!ok) return;

        this.voiceChatStream = await navigator.mediaDevices.getUserMedia({
            audio: { echoCancellation: true, noiseSuppression: true }
        });

        this.pc = new RTCPeerConnection({
            iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
        });

        this.voiceChatStream.getTracks().forEach(trk =>
            this.pc.addTrack(trk, this.voiceChatStream)
        );

        this.pc.ontrack = e => {
            console.warn('🎧 收到远端轨', e.streams[0]);
            const audio = new Audio();
            audio.srcObject = e.streams[0];
            audio.autoplay = true;
            audio.play()
                .then(() => console.warn('✅ 远端音频播放成功'))
                .catch(err => console.warn('❌ 远端音频播放被拦截', err));
        };

        this.pc.onicecandidate = e => {
            if (e.candidate) {
                this.socket.emit('webrtc-ice', {
                    to: remoteSocketId,
                    candidate: e.candidate
                });
            }
        };

        const offer = await this.pc.createOffer();
        await this.pc.setLocalDescription(offer);
        this.socket.emit('webrtc-offer', {
            to: remoteSocketId,
            offer
        });

        // 4. 状态指示器
        this.showVoiceChatIndicator();
        this.showNotification('已建立连接，请说话！', 'success');
    }
    sendMessage() {
        console.error("sendMessage")
        const messageInput = document.getElementById('messageInput');
        const message = messageInput.value.trim();
        
        if (!message || !this.isConnected) return;
        
        this.socket.emit('send-message', {
            message: message,
            username: this.username
        });
        
        messageInput.value = '';
        messageInput.focus();
    }
    
    addMessage(message) {
        console.error("addMessage")
        const messagesContainer = document.getElementById('messagesContainer');
        const messageElement = document.createElement('div');
        messageElement.className = `message ${message.socketId === this.socket.id ? 'own' : 'other'}`;
        
        const time = new Date(message.timestamp).toLocaleTimeString('zh-CN', {
            hour: '2-digit',
            minute: '2-digit'
        });
        
        messageElement.innerHTML = `
            <div class="message-info">
                <span class="message-username">${message.username}</span>
                <span class="message-time">${time}</span>
            </div>
            <div class="message-bubble">${this.escapeHtml(message.message)}</div>
        `;
        
        messagesContainer.appendChild(messageElement);
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }
    
    addVoiceMessage(message) {
        console.error("addVoiceMessage",message)
        const messagesContainer = document.getElementById('messagesContainer');
        const messageElement = document.createElement('div');
        messageElement.className = `message ${message.socketId === this.socket.id ? 'own' : 'other'}`;
        
        const time = new Date(message.timestamp).toLocaleTimeString('zh-CN', {
            hour: '2-digit',
            minute: '2-digit'
        });
        
        messageElement.innerHTML = `
            <div class="message-info">
                <span class="message-username">${message.username}</span>
                <span class="message-time">${time}</span>
            </div>
            <div class="voice-message">
                <button class="voice-play-btn" onclick="this.playVoiceMessage('${message.audioData}')">▶️</button>
                <div class="voice-info">
                    <div class="voice-duration">${Math.round(message.duration)}s</div>
                    <div class="voice-waveform"></div>
                </div>
            </div>
        `;
        
        messagesContainer.appendChild(messageElement);
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }
    
    playVoiceMessage(audioData) {
        console.error("playVoiceMessage",audioData)
        const audio = new Audio(audioData);
        audio.play().catch(error => {
            console.error('播放语音消息失败:', error);
            this.showNotification('播放语音消息失败', 'error');
        });
    }
    
    addSystemMessage(text) {
        console.error("addSystemMessage",text)
        const messagesContainer = document.getElementById('messagesContainer');
        const messageElement = document.createElement('div');
        messageElement.className = 'message system';
        messageElement.style.textAlign = 'center';
        messageElement.style.margin = '10px 0';
        messageElement.style.color = '#666';
        messageElement.style.fontSize = '0.9rem';
        messageElement.innerHTML = `<em>${text}</em>`;
        
        messagesContainer.appendChild(messageElement);
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }
    
    updateUserCount(count) {
        document.getElementById('userCount').textContent = count;
    }
    
    handleTyping() {
        // 这里可以添加输入状态指示器
        // 为了简化，暂时不实现
    }
    
    copyUrl() {
        const url = window.location.href;
        navigator.clipboard.writeText(url).then(() => {
            this.showNotification('链接已复制到剪贴板', 'success');
        }).catch(() => {
            // 降级方案
            const textArea = document.createElement('textarea');
            textArea.value = url;
            document.body.appendChild(textArea);
            textArea.select();
            document.execCommand('copy');
            document.body.removeChild(textArea);
            this.showNotification('链接已复制到剪贴板', 'success');
        });
    }
    
    shareRoom() {
        const url = window.location.href;
        const title = `RichardoAW 聊天室: ${this.roomId}`;
        
        if (navigator.share) {
            navigator.share({
                title: title,
                url: url
            });
        } else {
            this.copyUrl();
        }
    }
    
    showNotification(message, type = 'info') {
        const notification = document.getElementById('notification');
        notification.textContent = message;
        notification.className = `notification show ${type}`;
        
        setTimeout(() => {
            notification.classList.remove('show');
        }, 3000);
    }
    
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
    
    // 表情包功能
    setupEmojiPicker() {
        const emojiGrid = document.getElementById('emojiGrid');
        const categories = document.querySelectorAll('.emoji-category');
        
        // 加载默认表情包
        this.loadEmojiCategory('smileys');
        
        // 分类切换
        categories.forEach(category => {
            category.addEventListener('click', () => {
                categories.forEach(c => c.classList.remove('active'));
                category.classList.add('active');
                this.loadEmojiCategory(category.dataset.category);
            });
        });
        
        // 点击外部关闭表情包选择器
        document.addEventListener('click', (e) => {
            const emojiPicker = document.getElementById('emojiPicker');
            const emojiBtn = document.getElementById('emojiBtn');
            if (!emojiPicker.contains(e.target) && !emojiBtn.contains(e.target)) {
                emojiPicker.style.display = 'none';
            }
        });
    }
    
    loadEmojiCategory(category) {
        const emojiGrid = document.getElementById('emojiGrid');
        emojiGrid.innerHTML = '';
        
        this.emojiData[category].forEach(emoji => {
            const emojiItem = document.createElement('button');
            emojiItem.className = 'emoji-item';
            emojiItem.textContent = emoji;
            emojiItem.addEventListener('click', () => this.insertEmoji(emoji));
            emojiGrid.appendChild(emojiItem);
        });
    }
    
    toggleEmojiPicker() {
        const emojiPicker = document.getElementById('emojiPicker');
        if (emojiPicker.style.display === 'none' || emojiPicker.style.display === '') {
            emojiPicker.style.display = 'block';
        } else {
            emojiPicker.style.display = 'none';
        }
    }
    
    insertEmoji(emoji) {
        const messageInput = document.getElementById('messageInput');
        const cursorPos = messageInput.selectionStart;
        const textBefore = messageInput.value.substring(0, cursorPos);
        const textAfter = messageInput.value.substring(cursorPos);
        
        messageInput.value = textBefore + emoji + textAfter;
        messageInput.focus();
        messageInput.setSelectionRange(cursorPos + emoji.length, cursorPos + emoji.length);
        
        // 关闭表情包选择器
        document.getElementById('emojiPicker').style.display = 'none';
    }
    
    // 语音输入功能
    async toggleVoiceInput() {
        if (this.isRecording) {
            this.stopVoiceInput();
        } else {
            await this.startVoiceInput();
        }
    }
        /* 新增：增加一个对端 */
            /* 新增：增加一个对端（带日志） */
    async addPeer(socketId, stream, isInitiator = false) {
        if (this.peers.has(socketId)) return;

        const pc = new RTCPeerConnection({
            iceServers: [{urls: 'stun:stun.l.google.com:19302'}]
        });

        // ✅ 日志：送出本地轨道
        stream.getTracks().forEach(t => {
            console.warn(`📤 [addPeer] 送出本地 ${t.kind} 轨 → ${socketId}`, t.id);
            pc.addTrack(t, stream);
        });

        // ✅ 日志：收到远端轨道
        pc.ontrack = e => {
            console.warn(`🔊 [ontrack] 收到来自 ${socketId} 的远端流`, e.streams[0]);
            console.warn(`🔊 [ontrack] 音频轨道列表`, e.streams[0].getAudioTracks());
            const audio = new Audio();
            audio.srcObject = e.streams[0];
            audio.autoplay = true;
            audio.volume = 1;
            audio.muted = false;
            audio.play()
                .then(() => console.warn(`✅ [ontrack] 音频播放成功 ${socketId}`))
                .catch(err => console.warn(`❌ [ontrack] 音频播放失败 ${socketId}`, err));
        };

        pc.onicecandidate = evt => {
            if (evt.candidate) {
                console.warn(`🧊 [ICE] 转发候选 → ${socketId}`, evt.candidate);
                this.socket.emit('webrtc-ice', {to: socketId, candidate: evt.candidate});
            }
        };

        this.peers.set(socketId, {pc, stream: null});
        if (isInitiator) {
            console.warn(`🚀 [addPeer] 创建 Offer → ${socketId}`);
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            this.socket.emit('webrtc-offer', {to: socketId, offer});
        }
    }

    /* 新增：移除一个对端（带日志） */
    removePeer(socketId) {
        const peer = this.peers.get(socketId);
        if (!peer) return;
        console.warn(`👋 [removePeer] 关闭 peer ${socketId}`);
        peer.pc.close();
        this.peers.delete(socketId);
    }
    async startVoiceInput() {
        const ok = await MicPermission.requestMicPermission();
        if (!ok) return;                       // 用户没给权限，直接返回

        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            this.mediaRecorder = new MediaRecorder(stream);
            this.audioChunks = [];
            
            this.mediaRecorder.ondataavailable = (event) => {
                this.audioChunks.push(event.data);
            };
            
            this.mediaRecorder.onstop = () => {
                const audioBlob = new Blob(this.audioChunks, { type: 'audio/wav' });
                this.processVoiceInput(audioBlob);
                stream.getTracks().forEach(track => track.stop());
            };
            
            this.mediaRecorder.start();
            this.isRecording = true;
            
            // 更新UI
            document.getElementById('voiceInputStatus').style.display = 'flex';
            document.getElementById('voiceInputBtn').classList.add('active');
            document.getElementById('voiceInputBtn').textContent = '⏹️';
            
            this.showNotification('开始录音，请说话...', 'info');
            
        } catch (error) {
            console.error('无法访问麦克风:', error);
            this.showNotification('无法访问麦克风，请检查权限设置', 'error');
        }
    }
    
    stopVoiceInput() {
        if (this.mediaRecorder && this.isRecording) {
            this.mediaRecorder.stop();
            this.isRecording = false;
            
            // 更新UI
            document.getElementById('voiceInputStatus').style.display = 'none';
            document.getElementById('voiceInputBtn').classList.remove('active');
            document.getElementById('voiceInputBtn').textContent = '🎤';
        }
    }
    
    async processVoiceInput(audioBlob) {
        try {
            // 这里可以集成语音识别API，如Web Speech API或第三方服务
            // 为了演示，我们使用Web Speech API
            if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
                const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
                const recognition = new SpeechRecognition();
                
                recognition.lang = 'zh-CN';
                recognition.continuous = false;
                recognition.interimResults = false;
                
                recognition.onresult = (event) => {
                    const transcript = event.results[0][0].transcript;
                    document.getElementById('messageInput').value = transcript;
                    this.showNotification('语音识别完成', 'success');
                };
                
                recognition.onerror = (event) => {
                    console.error('语音识别错误:', event.error);
                    this.showNotification('语音识别失败，请重试', 'error');
                };
                
                recognition.start();
            } else {
                // 降级方案：发送语音文件
                this.sendVoiceMessage(audioBlob);
            }
        } catch (error) {
            console.error('语音处理错误:', error);
            this.showNotification('语音处理失败', 'error');
        }
    }
    
    sendVoiceMessage(audioBlob) {
        // 将语音文件转换为Base64发送
        const reader = new FileReader();
        reader.onload = () => {
            const base64Audio = reader.result;
            this.socket.emit('send-voice-message', {
                audioData: base64Audio,
                username: this.username,
                duration: audioBlob.size / 1000 // 简单估算时长
            });
        };
        reader.readAsDataURL(audioBlob);
    }
    
    // 语音聊天功能
    // toggleVoiceChat() {
    //     const modal = document.getElementById('voiceChatModal');
    //     modal.style.display = 'flex';
        
    //     // 重置状态
    //     this.selectedUser = null;
    //     document.getElementById('loadUserList').style.display = 'inline-block';
    //     document.getElementById('requestVoiceChat').style.display = 'none';
    //     document.getElementById('requestVoiceChat').disabled = true;
    //     document.getElementById('voiceChatStatus').innerHTML = '<p>点击"加载用户列表"查看房间内的用户</p>';
    // }
        /* 替换原 toggleVoiceChat（带日志） */
    async toggleVoiceChat() {
        if (this.voiceChatActive) {
            /* —— 挂断 —— */
            console.warn('[toggleVoiceChat] 挂断语音');
            for (const socketId of this.peers.keys()) {
                console.warn(`[toggleVoiceChat] 发送 webrtc-leave → ${socketId}`);
                this.socket.emit('webrtc-leave', {to: socketId});
                this.removePeer(socketId);
            }
            if (this.voiceChatStream) {
                console.warn('[toggleVoiceChat] 停止本地流');
                this.voiceChatStream.getTracks().forEach(t => t.stop());
                this.voiceChatStream = null;
            }
            this.voiceChatActive = false;
            this.hideVoiceChatIndicator();
            this.showNotification('你已退出语音聊天', 'info');
            document.getElementById('voiceChatBtn').textContent = '🎤 加入语音';
            return;
        }

        /* —— 加入 —— */
        console.warn('[toggleVoiceChat] 加入语音');
        const ok = await MicPermission.requestMicPermission();
        if (!ok) return;
        this.voiceChatActive = true;
        this.voiceChatStream = await navigator.mediaDevices.getUserMedia({
            audio: {echoCancellation: true, noiseSuppression: true}
        });
        console.warn('[toggleVoiceChat] 本地麦克风流拿到', this.voiceChatStream);

        // 给当前房间所有其他用户建 Peer
        await this.loadUserList();   // 先强制拉一次
        await new Promise(r => setTimeout(r, 300)); // 等 300ms 渲染
        const roomUsers = Array.from(document.querySelectorAll('.user-item'))
            .map(n => n.dataset.socketId)   // 注意大小写
            .filter(id => id && id !== this.socket.id);
        console.warn('[toggleVoiceChat] 房间其他用户', roomUsers);

        for (const id of roomUsers) {
            await this.addPeer(id, this.voiceChatStream, true);
        }

        this.showVoiceChatIndicator();
        this.showNotification('你已加入语音聊天', 'success');
        document.getElementById('voiceChatBtn').textContent = '⏹ 挂断语音';
    }
    // 关闭语音聊天模态框
    closeVoiceChatModal() {
        const modal = document.getElementById('voiceChatModal');
        modal.style.display = 'none';
        
        // 重置状态
        this.selectedUser = null;
        document.getElementById('loadUserList').style.display = 'inline-block';
        document.getElementById('requestVoiceChat').style.display = 'none';
        document.getElementById('requestVoiceChat').disabled = true;
        document.getElementById('voiceChatStatus').innerHTML = '<p>点击"加载用户列表"查看房间内的用户</p>';
    }
    
    // 加载用户列表
    loadUserList() {
        const userList = document.getElementById('userList');
        userList.innerHTML = '';
        
        // 检查是否有其他用户在线
        const userCount = parseInt(document.getElementById('userCount').textContent);
        if (userCount <= 1) {
            userList.innerHTML = '<p style="text-align: center; color: #666; padding: 20px;">房间内没有其他用户</p>';
            document.getElementById('voiceChatStatus').innerHTML = '<p>房间内没有其他用户，无法进行语音聊天</p>';
            return;
        }
        
        // 获取房间内所有用户
        this.socket.emit('get-room-users');
        
        // 更新UI
        document.getElementById('loadUserList').style.display = 'none';
        document.getElementById('voiceChatStatus').innerHTML = '<p>选择一个用户开始语音聊天申请</p>';
    }
    
    // 更新用户列表
    updateUserList(users) {
        const userList = document.getElementById('userList');
        userList.innerHTML = '';
        
        users.forEach(user => {
            if (user.username !== this.username) {
                this.addUserToList(user.username, user.socketId, user.status);
            }
        });
    }
    
    // 添加用户到列表
    addUserToList(username, socketId, status = 'online') {
        const userList = document.getElementById('userList');
        const userItem = document.createElement('div');
        userItem.className = 'user-item';
        userItem.dataset.username = username;
        userItem.dataset.socketId = socketId;
        
        const avatar = username.charAt(0).toUpperCase();
        
        userItem.innerHTML = `
            <div class="user-avatar">${avatar}</div>
            <div class="user-info">
                <div class="user-name">${username}</div>
                <div class="user-status ${status}">${this.getStatusText(status)}</div>
            </div>
        `;
        
        userItem.addEventListener('click', () => this.selectUser(userItem, username, socketId));
        userList.appendChild(userItem);
    }
    
    // 从列表中移除用户
    removeUserFromList(username) {
        const userItem = document.querySelector(`[data-username="${username}"]`);
        if (userItem) {
            userItem.remove();
        }
    }
    
    // 选择用户
    selectUser(userItem, username, socketId) {
        // 清除之前的选择
        document.querySelectorAll('.user-item').forEach(item => {
            item.classList.remove('selected');
        });
        
        // 选择当前用户
        userItem.classList.add('selected');
        this.selectedUser = { username, socketId };
        
        // 显示申请按钮
        document.getElementById('requestVoiceChat').style.display = 'inline-block';
        document.getElementById('requestVoiceChat').disabled = false;
        document.getElementById('voiceChatStatus').innerHTML = `<p>已选择 ${username}，点击申请按钮开始语音聊天</p>`;
    }
    
    // 获取状态文本
    getStatusText(status) {
        switch (status) {
            case 'online': return '在线';
            case 'voice-chat': return '语音聊天中';
            case 'offline': return '离线';
            default: return '在线';
        }
    }
    
    // 申请语音聊天
    requestVoiceChat() {
        document.getElementById('loadUserList').style.display = 'none';
        if (!this.selectedUser) {
            this.showNotification('请先选择一个用户', 'warning');
            return;
        }
        
        this.socket.emit('request-voice-chat', {
            username: this.username,
            targetUser: this.selectedUser.username,
            targetSocketId: this.selectedUser.socketId
        });
        
        // 更新UI
        document.getElementById('requestVoiceChat').style.display = 'none';
        document.getElementById('stopVoiceChat').style.display = 'inline-block';
        document.getElementById('voiceChatStatus').innerHTML = `<p>⏳ 等待 ${this.selectedUser.username} 响应语音聊天申请...</p>`;
        
        this.showNotification(`已向 ${this.selectedUser.username} 发送语音聊天申请`, 'info');
    }
    
    // 显示语音聊天申请
    showVoiceChatRequest(data) {
        this.remoteRequesterId = data.requesterId;   // 新增
        this.remoteSocketId    = data.requesterId;   // 新增
        console.error('收到语音申请:', data);
        this.remoteRequesterId = data.requesterId;
        document.getElementById('requesterName').textContent = data.username;
        document.getElementById('voiceChatRequestModal').style.display = 'flex';
        // this.remoteRequesterId = data.requesterId;   // <-- 记下是谁申请的
        // 30 秒超时自动拒绝
        setTimeout(() => {
            if (document.getElementById('voiceChatRequestModal').style.display === 'flex') {
                this.rejectVoiceChat();
            }
        }, 30000);
    }
    // showVoiceChatRequest(data) {
    //     document.getElementById('requesterName').textContent = data.username;
    //     document.getElementById('voiceChatRequestModal').style.display = 'flex';
        
    //     // 自动关闭申请通知（30秒后）
    //     setTimeout(() => {
    //         this.rejectVoiceChat();
    //     }, 30000);
    // }
    async acceptVoiceChat() {
        console.error('>>> 进入 acceptVoiceChat 了');
        console.error('remoteRequesterId:', this.remoteRequesterId);
        if (!this.remoteRequesterId) {
            console.error('remoteRequesterId 为空，无法建立连接');
            return;
        }
        const ok = await MicPermission.requestMicPermission();
        if (!ok) return;

        // 1. 拿麦克风
        this.voiceChatStream = await navigator.mediaDevices.getUserMedia({
            audio: { echoCancellation: true, noiseSuppression: true }
        });

        // 2. 建 PeerConnection
        this.pc = new RTCPeerConnection({
            iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
        });

        // 3. 本地轨
        this.voiceChatStream.getTracks().forEach(trk =>
            this.pc.addTrack(trk, this.voiceChatStream)
        );

        // 4. 远端轨播放
        this.pc.ontrack = e => {
            console.warn('🎧 收到远端轨', e.streams[0]);
            const audio = new Audio();
            audio.srcObject = e.streams[0];
            audio.autoplay = true;
            audio.play()
                .then(() => console.warn('✅ 远端音频播放成功'))
                .catch(err => console.warn('❌ 远端音频播放被拦截', err));
        };

        // 5. ICE 转发
        this.pc.onicecandidate = e => {
            if (e.candidate) {
                this.socket.emit('webrtc-ice', {
                    to: this.remoteSocketId,
                    candidate: e.candidate
                });
            }
        };

        // 6. 创建 Offer 并发给申请者
        const offer = await this.pc.createOffer();
        await this.pc.setLocalDescription(offer);
        this.socket.emit('webrtc-offer', {
            to: this.remoteRequesterId,
            offer
        });

        // 7. 通知服务器“我接受了”
        this.socket.emit('accept-voice-chat', {
            username: this.username,
            requesterId: this.remoteRequesterId   // 让服务器知道给谁回
        });

        // 8. 关闭弹窗 + 指示器
        document.getElementById('voiceChatRequestModal').style.display = 'none';
        this.showVoiceChatIndicator();
        this.showNotification('已接受并建立连接，请说话！', 'success');
    }
    // // 接收语音
    // async acceptVoiceChat() {
    // const ok = await MicPermission.requestMicPermission();
    // if (!ok) return;

    // // 1. 拿到麦克风
    // this.voiceChatStream = await navigator.mediaDevices.getUserMedia({
    //     audio: { echoCancellation: true, noiseSuppression: true }
    // });

    // // 2. 创建 RTCPeerConnection
    // this.pc = new RTCPeerConnection({
    //     iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]   // 内网也够用
    // });

    // // 3. 把本地轨送出去
    // this.voiceChatStream.getTracks().forEach(trk =>
    //     this.pc.addTrack(trk, this.voiceChatStream)
    // );

    // // 4. 收到远端轨就播放
    // this.pc.ontrack = (e) => {
    //     const audio = new Audio();
    //     audio.srcObject = e.streams[0];
    //     audio.autoplay = true;
    //     audio.play().catch(console.error);
    // };

    // // 5. ICE 候选转发
    // this.pc.onicecandidate = (e) => {
    //     if (e.candidate) {
    //     this.socket.emit('webrtc-ice', {
    //         to: this.remoteSocketId,               // 对端 socketId（见下文）
    //         candidate: e.candidate
    //     });
    //     }
    // };

    // // 6. 创建 Offer 并发给对端
    // const offer = await this.pc.createOffer();
    // await this.pc.setLocalDescription(offer);
    // this.socket.emit('webrtc-offer', {
    //     to: this.remoteSocketId,
    //     offer
    // });

    // // 7. 关闭申请弹窗 & 指示器
    // document.getElementById('voiceChatRequestModal').style.display = 'none';
    // this.showVoiceChatIndicator();
    // this.showNotification('已接受并建立连接，请说话！', 'success');
    // }
    
    // 拒绝语音聊天申请
    rejectVoiceChat() {
    this.socket.emit('reject-voice-chat', {
        username: this.username,
        requesterId: this.remoteRequesterId   // <-- 新增
    });
        document.getElementById('voiceChatRequestModal').style.display = 'none';
        this.showNotification('已拒绝语音聊天申请', 'info');
    }
    // rejectVoiceChat() {
    //     this.socket.emit('reject-voice-chat', {
    //         username: this.username
    //     });
        
    //     // 关闭申请模态框
    //     document.getElementById('voiceChatRequestModal').style.display = 'none';
        
    //     this.showNotification('已拒绝语音聊天申请', 'info');
    // }
    handleVoiceChatAccepted(data) {
        // 复位 UI
        document.getElementById('requestVoiceChat').style.display = 'inline-block';
        document.getElementById('stopVoiceChat').style.display = 'none';
        document.getElementById('voiceChatStatus').innerHTML =
            '<p>对方已接受，正在建立音频通道...</p>';

        // 记下对端是谁
        this.remoteSocketId = data.from;
        this.startWebRTCAsCaller(this.remoteSocketId);
        // 发起方在这里**什么都不用做**，等对方发来的 Answer 即可
    }
    // // 处理语音聊天被接受
    // handleVoiceChatAccepted(data) {
    //     document.getElementById('voiceChatStatus').innerHTML = '<p>✅ 语音聊天申请已被接受，正在连接...</p>';
    //     this.showNotification(`${data.username} 接受了语音聊天申请`, 'success');
    //     // 1. 弹个状态
    //     this.showNotification(`${data.username} 接受了语音聊天`, 'success');

    //     // 2. 真正开始 WebRTC（发起方）
    //     this.startWebRTCAsCaller(data.from /* 对端 socketId */);
    // }
    
    // 处理语音聊天被拒绝
    handleVoiceChatRejected(data) {
    // 复位 UI
    document.getElementById('requestVoiceChat').style.display = 'inline-block';
    document.getElementById('stopVoiceChat').style.display = 'none';
    document.getElementById('voiceChatStatus').innerHTML =
        '<p>点击申请按钮向房间内其他用户申请语音聊天</p>';
    this.showNotification(`${data.username} 拒绝了语音聊天申请`, 'warning');
    }
    // handleVoiceChatRejected(data) {
    //     document.getElementById('requestVoiceChat').style.display = 'inline-block';
    //     document.getElementById('stopVoiceChat').style.display = 'none';
    //     document.getElementById('voiceChatStatus').innerHTML = '<p>❌ 语音聊天申请被拒绝</p>';
    //     this.showNotification(`${data.username} 拒绝了语音聊天申请`, 'warning');
    // }
    
    // 处理语音聊天开始
    handleVoiceChatStarted(data) {
        this.showVoiceChatIndicator();
        this.addSystemMessage(`语音聊天已开始，参与者: ${data.participants.join(', ')}`);
    }
    
    // 处理语音聊天结束
    handleVoiceChatEnded(data) {
        this.hideVoiceChatIndicator();
        this.addSystemMessage(`语音聊天已结束`);
    }
    
    // 显示语音聊天状态指示器
    showVoiceChatIndicator() {
        const indicator = document.getElementById('voiceChatIndicator');
        indicator.classList.add('active');
        indicator.classList.add('recording');
    }
    
    // 隐藏语音聊天状态指示器
    hideVoiceChatIndicator() {
        const indicator = document.getElementById('voiceChatIndicator');
        indicator.classList.remove('active');
        indicator.classList.remove('recording');
    }
    
    // 结束语音聊天
    stopVoiceChat() {
        if (this.pc) {
            this.pc.close();
            this.pc = null;
        }
        if (this.voiceChatStream) {
            this.voiceChatStream.getTracks().forEach(track => track.stop());
            this.voiceChatStream = null;
        }
        
        this.voiceChatActive = false;
        
        // 通知服务器结束语音聊天
        this.socket.emit('end-voice-chat', {
            username: this.username
        });
        
        // 更新UI
        document.getElementById('requestVoiceChat').style.display = 'inline-block';
        document.getElementById('stopVoiceChat').style.display = 'none';
        document.getElementById('voiceChatStatus').innerHTML = '<p>点击申请按钮向房间内其他用户申请语音聊天</p>';
        
        // 隐藏状态指示器
        this.hideVoiceChatIndicator();
        
        // 关闭模态框
        document.getElementById('voiceChatModal').style.display = 'none';
        
        this.showNotification('语音聊天已结束', 'info');
    }
}

// 初始化聊天室
document.addEventListener('DOMContentLoaded', () => {
    new ChatRoom();
});
