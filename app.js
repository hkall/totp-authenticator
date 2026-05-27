/**
 * TOTP认证器主应用
 */

class TOTPApp {
    constructor() {
        this.accounts = this.loadAccounts();
        this.currentTimer = null;

        this.init();
    }

    init() {
        this.bindEvents();
        this.renderAccounts();
        this.startTimer();

        // 页面从后台恢复时立即刷新
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden) {
                this.refreshIfNeeded();
            }
        });

        // 注册 Service Worker（用于PWA）
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.register('sw.js').catch(() => {
                // Service Worker 注册失败，忽略
            });
        }
    }

    /**
     * 绑定事件
     */
    bindEvents() {
        // 添加账户按钮
        document.getElementById('add-account-btn').addEventListener('click', () => {
            this.showModal();
        });

        // 保存账户
        document.getElementById('save-btn').addEventListener('click', () => {
            this.saveAccount();
        });

        // 取消按钮
        document.getElementById('cancel-btn').addEventListener('click', () => {
            this.hideModal();
        });

        // 点击模态框背景关闭
        document.getElementById('add-modal').addEventListener('click', (e) => {
            if (e.target.id === 'add-modal') {
                this.hideModal();
            }
        });

        // 支持粘贴URI格式 (otpauth://)
        document.getElementById('account-key').addEventListener('paste', (e) => {
            setTimeout(() => {
                this.parseOtpAuthUri();
            }, 0);
        });

        // 键盘事件
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                this.hideModal();
            }
        });
    }

    /**
     * 解析 otpauth:// URI格式
     */
    parseOtpAuthUri() {
        const keyInput = document.getElementById('account-key');
        const value = keyInput.value.trim();

        if (value.startsWith('otpauth://')) {
            try {
                const url = new URL(value);
                const params = url.searchParams;

                const secret = params.get('secret');
                const issuer = params.get('issuer') || '';
                const accountName = decodeURIComponent(url.pathname.split(':')[1] || url.pathname.split('/')[2] || '');

                if (secret) {
                    document.getElementById('account-name').value = accountName;
                    document.getElementById('account-key').value = secret;
                    document.getElementById('account-issuer').value = issuer;
                }
            } catch (e) {
                // 解析失败，忽略
            }
        }
    }

    /**
     * 加载账户
     */
    loadAccounts() {
        try {
            const data = localStorage.getItem('totp_accounts');
            return data ? JSON.parse(data) : [];
        } catch (e) {
            return [];
        }
    }

    /**
     * 保存账户到本地存储
     */
    saveToStorage() {
        localStorage.setItem('totp_accounts', JSON.stringify(this.accounts));
    }

    /**
     * 显示添加账户模态框
     */
    showModal() {
        document.getElementById('add-modal').classList.add('active');
        document.getElementById('account-name').focus();
    }

    /**
     * 隐藏模态框
     */
    hideModal() {
        document.getElementById('add-modal').classList.remove('active');
        document.getElementById('account-name').value = '';
        document.getElementById('account-key').value = '';
        document.getElementById('account-issuer').value = '';
    }

    /**
     * 保存账户
     */
    async saveAccount() {
        const name = document.getElementById('account-name').value.trim();
        // 清理密钥：移除所有空白字符（包括零宽空格等）和非法字符
        let key = document.getElementById('account-key').value;
        // 移除所有空白字符，包括 Unicode 空格和零宽字符
        key = key.replace(/[\s​-‍﻿ 　]/g, '').toUpperCase();
        // 只保留有效的 Base32 字符
        key = key.replace(/[^A-Z2-7=]/g, '');
        const issuer = document.getElementById('account-issuer').value.trim();

        if (!name) {
            this.showToast('请输入账户名称');
            return;
        }

        if (!key) {
            this.showToast('请输入密钥');
            return;
        }

        // 验证密钥长度（至少需要 8 个字符才能解码出至少 5 个字节）
        if (key.length < 8) {
            this.showToast('密钥长度不足，至少需要 8 个字符');
            return;
        }

        // 验证密钥是否有效
        try {
            const decodedKey = TOTP.base32Decode(key);
            if (decodedKey.length < 5) {
                this.showToast('密钥解码后长度不足');
                return;
            }
            await TOTP.generate(key);
        } catch (e) {
            this.showToast('密钥无效，请检查');
            return;
        }

        // 添加账户
        this.accounts.push({
            id: Date.now().toString(),
            name,
            key,
            issuer
        });

        this.saveToStorage();
        this.hideModal();
        this.renderAccounts();
        this.showToast('账户添加成功');
    }

    /**
     * 删除账户
     */
    deleteAccount(id) {
        if (confirm('确定要删除此账户吗？')) {
            this.accounts = this.accounts.filter(acc => acc.id !== id);
            this.saveToStorage();
            this.renderAccounts();
            this.showToast('账户已删除');
        }
    }

    /**
     * 渲染账户列表
     */
    async renderAccounts() {
        const container = document.getElementById('accounts-list');

        if (this.accounts.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <p>还没有添加任何账户</p>
                    <p>点击下方按钮添加</p>
                </div>
            `;
            return;
        }

        container.innerHTML = '';

        for (const account of this.accounts) {
            const card = document.createElement('div');
            card.className = 'account-card';
            card.dataset.id = account.id;

            const code = await TOTP.generate(account.key);
            const formattedCode = `${code.slice(0, 3)} ${code.slice(3)}`;

            card.innerHTML = `
                <div class="account-header">
                    <div>
                        <div class="account-name">${this.escapeHtml(account.name)}</div>
                        ${account.issuer ? `<div class="account-issuer">${this.escapeHtml(account.issuer)}</div>` : ''}
                    </div>
                    <button class="delete-btn" title="删除">✕</button>
                </div>
                <div class="account-code" title="点击复制">${formattedCode}</div>
            `;

            // 复制功能
            card.querySelector('.account-code').addEventListener('click', async (e) => {
                await this.copyToClipboard(code);
                e.target.classList.add('copied');
                setTimeout(() => e.target.classList.remove('copied'), 300);
            });

            // 删除功能
            card.querySelector('.delete-btn').addEventListener('click', (e) => {
                e.stopPropagation();
                this.deleteAccount(account.id);
            });

            container.appendChild(card);
        }
    }

    /**
     * 更新验证码
     */
    async updateCodes() {
        const cards = document.querySelectorAll('.account-card');

        for (const card of cards) {
            const account = this.accounts.find(acc => acc.id === card.dataset.id);
            if (account) {
                const code = await TOTP.generate(account.key);
                const formattedCode = `${code.slice(0, 3)} ${code.slice(3)}`;
                const codeEl = card.querySelector('.account-code');
                codeEl.textContent = formattedCode;
            }
        }
    }

    /**
     * 启动计时器
     */
    startTimer() {
        let lastCounter = Math.floor(Date.now() / 1000 / 30);

        const update = async () => {
            const now = Date.now();
            const nowCounter = Math.floor(now / 1000 / 30);

            // 时间窗口变化时更新验证码
            if (nowCounter !== lastCounter) {
                lastCounter = nowCounter;
                await this.updateCodes();
            }

            const remaining = 30 - Math.floor((now / 1000) % 30);

            // 更新计时器显示
            document.getElementById('timer-text').textContent = remaining;

            // 更新进度环
            const progress = document.getElementById('timer-progress');
            const offset = 283 - (remaining / 30) * 283;
            progress.style.strokeDashoffset = offset;

            // 颜色变化（低于10秒时变红）
            if (remaining <= 10) {
                progress.style.stroke = '#e74c3c';
                document.getElementById('timer-text').style.color = '#e74c3c';
            } else {
                progress.style.stroke = '#4a90d9';
                document.getElementById('timer-text').style.color = '#4a90d9';
            }
        };

        update();
        this.currentTimer = setInterval(update, 1000);
    }

    /**
     * 页面恢复时按需刷新
     */
    async refreshIfNeeded() {
        const nowCounter = Math.floor(Date.now() / 1000 / 30);
        const cards = document.querySelectorAll('.account-card');

        for (const card of cards) {
            const account = this.accounts.find(acc => acc.id === card.dataset.id);
            if (account) {
                const code = await TOTP.generate(account.key);
                const formattedCode = `${code.slice(0, 3)} ${code.slice(3)}`;
                const codeEl = card.querySelector('.account-code');
                codeEl.textContent = formattedCode;
            }
        }

        // 更新计时器显示
        const remaining = 30 - Math.floor((Date.now() / 1000) % 30);
        document.getElementById('timer-text').textContent = remaining;

        const progress = document.getElementById('timer-progress');
        const offset = 283 - (remaining / 30) * 283;
        progress.style.strokeDashoffset = offset;

        if (remaining <= 10) {
            progress.style.stroke = '#e74c3c';
            document.getElementById('timer-text').style.color = '#e74c3c';
        } else {
            progress.style.stroke = '#4a90d9';
            document.getElementById('timer-text').style.color = '#4a90d9';
        }
    }

    /**
     * 复制到剪贴板
     */
    async copyToClipboard(text) {
        try {
            await navigator.clipboard.writeText(text);
            this.showToast('已复制到剪贴板');
        } catch (e) {
            // 降级方案
            const textarea = document.createElement('textarea');
            textarea.value = text;
            document.body.appendChild(textarea);
            textarea.select();
            document.execCommand('copy');
            document.body.removeChild(textarea);
            this.showToast('已复制到剪贴板');
        }
    }

    /**
     * 显示提示消息
     */
    showToast(message) {
        const toast = document.getElementById('toast');
        toast.textContent = message;
        toast.classList.add('show');

        setTimeout(() => {
            toast.classList.remove('show');
        }, 2000);
    }

    /**
     * HTML转义
     */
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
}

// 启动应用
document.addEventListener('DOMContentLoaded', () => {
    new TOTPApp();
});