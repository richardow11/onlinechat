# RichardoAW - 在线匿名聊天室

RichardoAW 是一个通过简单URL就能快速生成在线匿名聊天室的Web应用。它的核心技术创新在于利用URL的独特性来标识和创建聊天会话。

## ✨ 特色功能

- 🚀 **无需注册登录** - 直接通过URL访问
- 🔗 **基于URL的私密聊天** - 每个URL对应一个独立的聊天室
- ⚡ **实时消息传输** - 基于WebSocket的即时通信
- 📱 **跨设备兼容** - 支持所有现代浏览器
- 🎨 **现代化UI** - 响应式设计，美观易用

## 🚀 快速开始

### 安装依赖

```bash
npm install
```

### 启动服务器

```bash
npm start
```

或者使用开发模式（自动重启）：

```bash
npm run dev
```

### 访问应用

打开浏览器访问：`http://localhost:3000`

## 📖 使用方法

### 创建聊天室

1. 在浏览器地址栏输入：`http://localhost:3000/你的自定义标识`
2. 例如：`http://localhost:3000/my-secret-chat`
3. 系统会自动创建名为 `my-secret-chat` 的聊天室

### 加入聊天室

1. 将完整的URL分享给其他人
2. 他们点击链接即可加入同一个聊天室
3. 开始实时聊天！
4. 可进行多人语音通话

### 示例URL

- `http://localhost:3000/team-meeting` - 团队会议聊天室
- `http://localhost:3000/family-chat` - 家庭聊天室
- `http://localhost:3000/project-alpha` - 项目讨论聊天室

## 🛠️ 技术栈

- **后端**: Node.js + Express + Socket.io
- **前端**: HTML5 + CSS3 + JavaScript (ES6+)
- **实时通信**: WebSocket
- **部署**: 支持Docker和云平台部署

## 📁 项目结构

```
personalchat/
├── server.js              # 服务器主文件
├── package.json          # 项目配置
├── README.md             # 项目文档
└── public/               # 前端文件
    ├── index.html        # 主页
    ├── chat.html         # 聊天室页面
    ├── styles.css        # 样式文件
    ├── index.js          # 主页脚本
    └── chat.js           # 聊天室脚本
```

## 🔧 配置选项

### 环境变量

- `PORT`: 服务器端口（默认: 3000）

### 自定义配置

可以在 `server.js` 中修改以下配置：

- 聊天室最大用户数
- 历史消息保存数量
- 房间自动清理时间

## 🌐 部署

### 本地部署

```bash
# 安装依赖
npm install

# 启动服务
npm start
```

### Docker部署

```dockerfile
FROM node:16-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
EXPOSE 3000
CMD ["npm", "start"]
```

### 云平台部署

支持部署到：
- Heroku
- Vercel
- Railway
- DigitalOcean
- AWS

## 🔒 安全特性

- 基于URL的房间隔离
- 无持久化用户数据
- 自动清理空房间
- 消息长度限制
- XSS防护

## 📱 移动端支持

- 响应式设计
- 触摸友好的界面
- 移动端优化的输入体验
- 支持移动端分享功能

## 🤝 贡献

欢迎提交Issue和Pull Request！

## 📄 许可证

MIT License

## 🆘 常见问题

### Q: 聊天室会永久保存吗？
A: 不会。聊天室在最后一个用户离开后会被标记为空闲，但消息历史会保留一段时间。

### Q: 支持文件传输吗？
A: 当前版本仅支持文本消息，文件传输功能在计划中。

### Q: 如何确保聊天隐私？
A: 每个聊天室都有唯一的URL，只有知道URL的人才能加入。建议使用复杂的房间名称。

### Q: 支持多少用户同时在线？
A: 理论上没有限制，但建议单个房间不超过100人以保证性能。

---

**RichardoAW** - 简单、高效的聊天体验 🚀


