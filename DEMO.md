# RichardoAW 演示指南

## 🎯 快速体验

### 1. 启动应用
```bash
# 方法1: 使用启动脚本（Windows）
双击 start.bat

# 方法2: 手动启动
npm install
npm start
```

### 2. 访问主页
打开浏览器访问：`http://localhost:3000`

### 3. 创建聊天室
在地址栏输入：`http://localhost:3000/你的聊天室名称`

例如：
- `http://localhost:3000/team-meeting`
- `http://localhost:3000/family-chat`
- `http://localhost:3000/project-alpha`

## 🎮 功能演示

### 创建聊天室
1. 访问 `http://localhost:3000/demo-chat`
2. 输入你的昵称
3. 开始聊天！

### 邀请朋友
1. 复制聊天室URL
2. 发送给朋友
3. 朋友点击链接即可加入

### 多设备测试
1. 在同一台电脑上打开多个浏览器标签页
2. 访问相同的聊天室URL
3. 使用不同的昵称
4. 观察实时消息同步

## 🔧 测试场景

### 场景1: 团队会议
- 创建房间：`http://localhost:3000/team-meeting-2024`
- 邀请团队成员
- 进行实时讨论

### 场景2: 家庭聊天
- 创建房间：`http://localhost:3000/family-chat`
- 分享给家人
- 保持联系

### 场景3: 项目协作
- 创建房间：`http://localhost:3000/project-alpha`
- 团队成员加入
- 讨论项目进展

## 📱 移动端测试

1. 确保手机和电脑在同一网络
2. 获取电脑的IP地址
3. 在手机浏览器访问：`http://你的IP:3000/移动测试`
4. 测试移动端功能

## 🐛 故障排除

### 常见问题

**Q: 无法连接服务器**
- 检查端口3000是否被占用
- 尝试重启服务器

**Q: 消息不实时同步**
- 检查网络连接
- 刷新页面重试

**Q: 移动端无法访问**
- 检查防火墙设置
- 确保设备在同一网络

### 调试模式

启动调试模式：
```bash
DEBUG=* npm start
```

## 🎉 享受聊天！

RichardoAW 让私密聊天变得如此简单！
