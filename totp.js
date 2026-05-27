/**
 * TOTP (Time-based One-Time Password) 实现
 * 基于 RFC 6238 标准
 */

class TOTP {
    /**
     * Base32 解码
     * @param {string} base32 - Base32编码的字符串
     * @returns {Uint8Array} 解码后的字节数组
     */
    static base32Decode(base32) {
        const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

        // 移除所有空白字符（包括零宽空格等 Unicode 空格）
        base32 = base32.replace(/[\s​-‍﻿ 　]/g, '').toUpperCase();
        // 移除填充字符
        base32 = base32.replace(/=/g, '');

        // 验证是否只包含有效字符
        for (let i = 0; i < base32.length; i++) {
            if (alphabet.indexOf(base32[i]) === -1) {
                throw new Error(`Invalid Base32 character at position ${i}: '${base32[i]}'`);
            }
        }

        let bits = '';
        for (let i = 0; i < base32.length; i++) {
            const val = alphabet.indexOf(base32[i]);
            bits += val.toString(2).padStart(5, '0');
        }

        const bytes = new Uint8Array(Math.floor(bits.length / 8));
        for (let i = 0; i < bytes.length; i++) {
            bytes[i] = parseInt(bits.substr(i * 8, 8), 2);
        }

        return bytes;
    }

    /**
     * HMAC-SHA1 实现
     * @param {Uint8Array} key - 密钥
     * @param {Uint8Array} message - 消息
     * @returns {Uint8Array} HMAC-SHA1 结果
     */
    static async hmacSha1(key, message) {
        const cryptoKey = await crypto.subtle.importKey(
            'raw',
            key,
            { name: 'HMAC', hash: 'SHA-1' },
            false,
            ['sign']
        );

        const signature = await crypto.subtle.sign('HMAC', cryptoKey, message);
        return new Uint8Array(signature);
    }

    /**
     * 动态截断
     * @param {Uint8Array} hmac - HMAC结果
     * @param {number} digits - OTP位数
     * @returns {string} OTP验证码
     */
    static dynamicTruncate(hmac, digits = 6) {
        const offset = hmac[hmac.length - 1] & 0x0f;

        const binary =
            ((hmac[offset] & 0x7f) << 24) |
            ((hmac[offset + 1] & 0xff) << 16) |
            ((hmac[offset + 2] & 0xff) << 8) |
            (hmac[offset + 3] & 0xff);

        const otp = binary % Math.pow(10, digits);
        return otp.toString().padStart(digits, '0');
    }

    /**
     * 生成TOTP验证码
     * @param {string} secret - Base32编码的密钥
     * @param {number} time - Unix时间戳（秒）
     * @param {number} timeStep - 时间步长（默认30秒）
     * @param {number} digits - 验证码位数（默认6位）
     * @returns {Promise<string>} TOTP验证码
     */
    static async generate(secret, time = null, timeStep = 30, digits = 6) {
        if (time === null) {
            time = Math.floor(Date.now() / 1000);
        }

        // 解码Base32密钥
        const key = this.base32Decode(secret);

        // 计算时间计数器
        let counter = Math.floor(time / timeStep);

        // 将计数器转换为大端字节序的8字节数组
        const counterBytes = new Uint8Array(8);
        for (let i = 7; i >= 0; i--) {
            counterBytes[i] = counter & 0xff;
            counter = counter >> 8;
        }

        // 计算HMAC-SHA1
        const hmac = await this.hmacSha1(key, counterBytes);

        // 动态截断生成验证码
        return this.dynamicTruncate(hmac, digits);
    }

    /**
     * 获取当前时间步的剩余秒数
     * @param {number} timeStep - 时间步长（默认30秒）
     * @returns {number} 剩余秒数
     */
    static getRemainingSeconds(timeStep = 30) {
        const currentSecond = Math.floor(Date.now() / 1000);
        return timeStep - (currentSecond % timeStep);
    }

    /**
     * 验证TOTP
     * @param {string} secret - Base32编码的密钥
     * @param {string} code - 用户输入的验证码
     * @param {number} window - 允许的时间窗口（前后各多少步）
     * @returns {Promise<boolean>} 验证结果
     */
    static async verify(secret, code, window = 1) {
        const currentTime = Math.floor(Date.now() / 1000);

        for (let i = -window; i <= window; i++) {
            const time = currentTime + i * 30;
            const expectedCode = await this.generate(secret, time);
            if (expectedCode === code) {
                return true;
            }
        }

        return false;
    }
}