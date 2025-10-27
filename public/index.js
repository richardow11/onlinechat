// 主页JavaScript功能
document.addEventListener('DOMContentLoaded', function() {
    const roomInput = document.getElementById('roomInput');
    const createRoomBtn = document.getElementById('createRoomBtn');
    
    // 创建聊天室功能
    createRoomBtn.addEventListener('click', function() {
        const roomName = roomInput.value.trim();
        if (roomName) {
            // 验证房间名称（只允许字母、数字、连字符和下划线）
            if (!/^[a-zA-Z0-9_-]+$/.test(roomName)) {
                alert('房间名称只能包含字母、数字、连字符和下划线');
                return;
            }
            
            // 跳转到聊天室
            window.location.href = `/${roomName}`;
        } else {
            alert('请输入房间名称');
        }
    });
    
    // 回车键创建房间
    roomInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            createRoomBtn.click();
        }
    });
    
    // 生成随机房间名称建议
    function generateRandomRoomName() {
        const adjectives = ['secret', 'private', 'cozy', 'quiet', 'safe', 'secure'];
        const nouns = ['chat', 'room', 'space', 'place', 'corner', 'zone'];
        const numbers = Math.floor(Math.random() * 1000);
        
        const adj = adjectives[Math.floor(Math.random() * adjectives.length)];
        const noun = nouns[Math.floor(Math.random() * nouns.length)];
        
        return `${adj}-${noun}-${numbers}`;
    }
    
    // 为输入框添加随机建议
    roomInput.addEventListener('focus', function() {
        if (!this.value) {
            this.placeholder = `例如: ${generateRandomRoomName()}`;
        }
    });
    
    roomInput.addEventListener('blur', function() {
        if (!this.value) {
            this.placeholder = '输入你的聊天室名称';
        }
    });
    
    // 添加一些动画效果
    const cards = document.querySelectorAll('.feature-card');
    cards.forEach((card, index) => {
        card.style.opacity = '0';
        card.style.transform = 'translateY(20px)';
        
        setTimeout(() => {
            card.style.transition = 'opacity 0.6s ease, transform 0.6s ease';
            card.style.opacity = '1';
            card.style.transform = 'translateY(0)';
        }, index * 200);
    });
});
