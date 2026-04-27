# TOTP认证器 - Web版

免费开源的TOTP认证器，支持GitHub、Google等双因素认证(2FA)。

## 功能特性

- ✅ 完全免费，无广告
- ✅ 离线可用，无需网络
- ✅ 数据本地存储，不上传服务器
- ✅ 支持添加多个账户
- ✅ 30秒自动刷新验证码
- ✅ 点击复制验证码
- ✅ 支持PWA，可添加到手机主屏幕

## 如何使用

### 方式一：本地打开

直接在浏览器中打开 `index.html` 文件即可使用。

### 方式二：部署到本地服务器

```bash
# 使用Python启动简单服务器
python -m http.server 8080

# 或使用Node.js
npx serve .
```

然后访问 `http://localhost:8080`

### 方式三：添加到手机主屏幕（推荐）

1. 在手机浏览器中打开此应用
2. 浏览器菜单 → "添加到主屏幕"
3. 之后像原生App一样使用

## 如何获取GitHub密钥

1. 登录GitHub → Settings → Password and authentication
2. 点击 "Enable two-factor authentication"
3. 选择 "Set up using an app"
4. GitHub会显示：
   - 一个二维码（可以截图保存）
   - 一串**密钥**（这是你需要的）
5. 复制密钥到本应用，填写账户名称（如"GitHub"）
6. 点击保存即可

## 安全说明

- 所有数据仅存储在你的浏览器本地（localStorage）
- 不会向任何服务器发送数据
- 密钥使用加密算法生成验证码，符合RFC 6238标准
- 建议备份密钥到安全位置

## 技术实现

- 基于RFC 6238标准的TOTP算法
- 使用Web Crypto API实现HMAC-SHA1
- 纯前端实现，无后端依赖

## 文件结构

```
totp-authenticator/
├── index.html      # 主页面
├── style.css       # 样式文件
├── totp.js         # TOTP算法实现
├── app.js          # 应用主逻辑
├── sw.js           # Service Worker（离线支持）
├── manifest.json   # PWA配置
└── README.md       # 说明文档
```