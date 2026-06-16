## 1. 架构设计

```mermaid
flowchart TB
    subgraph "浏览器前端"
        UI["React UI 层<br/>页面 + 组件"]
        Store["Zustand 状态管理<br/>密钥缓存 + 全局状态"]
        CryptoEngine["密码学引擎层<br/>Web Crypto API + libsodium.js"]
        KeyStore["密钥存储层<br/>IndexedDB + PBKDF2 加密"]
        AuditLog["审计日志层<br/>IndexedDB 日志存储"]
        PWA["PWA 层<br/>Service Worker"]
    end

    subgraph "外部（无服务端）"
        Browser["浏览器 Web Crypto API"]
        WASM["libsodium.wasm<br/>ChaCha20/Argon2id/scrypt/BLAKE2/Ed25519"]
    end

    UI --> Store
    UI --> CryptoEngine
    UI --> KeyStore
    UI --> AuditLog
    CryptoEngine --> Browser
    CryptoEngine --> WASM
    KeyStore --> Browser
    PWA --> UI
```

## 2. 技术说明

- **前端**：React@18 + TypeScript + Tailwind CSS@3 + Vite
- **初始化工具**：vite-init (react-ts 模板)
- **后端**：无（纯前端，所有运算在浏览器完成）
- **数据库**：IndexedDB（通过 idb 库操作）
- **密码学**：
  - Web Crypto API：AES、RSA、ECDSA、SHA 系列、HMAC、PBKDF2
  - libsodium.js（WASM）：ChaCha20、Argon2id、scrypt、BLAKE2b/2s、Ed25519、RIPEMD-160
  - 自实现：RC4（流密码，Web Crypto 不支持）
- **状态管理**：Zustand
- **路由**：react-router-dom
- **密码强度**：zxcvbn
- **X.509 证书**：node-forge（纯 JS 实现，浏览器端可用）
- **PWA**：vite-plugin-pwa

## 3. 路由定义

| 路由 | 用途 |
|------|------|
| `/` | 工作台——导航中心和状态概览 |
| `/encrypt` | 文本加解密——AES/ChaCha20/RC4 |
| `/rsa` | RSA 密钥对生成与管理 |
| `/sign` | 签名验证——RSA-PSS/PKCS1/Ed25519/ECDSA |
| `/hash` | 哈希计算与 HMAC |
| `/hybrid` | 混合加密——大文件 RSA+AES-GCM |
| `/password` | 密码生成器与强度评估 |
| `/certificate` | X.509 证书生成与解析 |
| `/keystore` | 密钥仓库——IndexedDB 管理 |
| `/audit` | 审计日志查看与导出 |

## 4. API 定义

无后端 API。所有操作通过前端模块完成：

### 4.1 密码学引擎接口

```typescript
interface CryptoEngine {
  aesEncrypt(params: {
    data: Uint8Array;
    keyLength: 128 | 192 | 256;
    mode: 'ECB' | 'CBC' | 'CFB' | 'OFB' | 'CTR' | 'GCM';
    key: Uint8Array;
    iv?: Uint8Array;
    aad?: Uint8Array;
  }): Promise<{ ciphertext: Uint8Array; iv: Uint8Array; tag?: Uint8Array }>;

  aesDecrypt(params: {
    ciphertext: Uint8Array;
    keyLength: 128 | 192 | 256;
    mode: 'ECB' | 'CBC' | 'CFB' | 'OFB' | 'CTR' | 'GCM';
    key: Uint8Array;
    iv: Uint8Array;
    tag?: Uint8Array;
    aad?: Uint8Array;
  }): Promise<Uint8Array>;

  chacha20Encrypt(params: {
    data: Uint8Array;
    key: Uint8Array;
    nonce: Uint8Array;
  }): Promise<Uint8Array>;

  rc4Encrypt(params: {
    data: Uint8Array;
    key: Uint8Array;
  }): Uint8Array;

  deriveKey(params: {
    password: string;
    salt: Uint8Array;
    kdf: 'PBKDF2' | 'scrypt' | 'Argon2id';
    keyLength: number;
    iterations?: number;
    memoryCost?: number;
    parallelism?: number;
  }): Promise<Uint8Array>;

  generateRSAKeyPair(modulusLength: 1024 | 2048 | 4096): Promise<CryptoKeyPair>;
  rsaEncrypt(data: Uint8Array, publicKey: CryptoKey): Promise<Uint8Array>;
  rsaDecrypt(data: Uint8Array, privateKey: CryptoKey): Promise<Uint8Array>;

  sign(params: {
    data: Uint8Array;
    privateKey: CryptoKey;
    algorithm: 'RSA-PSS' | 'RSASSA-PKCS1-v1_5' | 'Ed25519' | 'ECDSA';
    hash?: 'SHA-256' | 'SHA-384' | 'SHA-512';
  }): Promise<Uint8Array>;

  verify(params: {
    data: Uint8Array;
    signature: Uint8Array;
    publicKey: CryptoKey;
    algorithm: 'RSA-PSS' | 'RSASSA-PKCS1-v1_5' | 'Ed25519' | 'ECDSA';
    hash?: 'SHA-256' | 'SHA-384' | 'SHA-512';
  }): Promise<boolean>;

  hash(params: {
    data: Uint8Array;
    algorithm: 'MD5' | 'SHA-1' | 'SHA-224' | 'SHA-256' | 'SHA-384' | 'SHA-512' | 'SHA3-224' | 'SHA3-256' | 'SHA3-384' | 'SHA3-512' | 'BLAKE2b' | 'BLAKE2s' | 'RIPEMD-160';
  }): Promise<Uint8Array>;

  hmac(params: {
    key: Uint8Array;
    data: Uint8Array;
    hashAlgorithm: string;
  }): Promise<Uint8Array>;

  hybridEncrypt(params: {
    data: Uint8Array;
    rsaPublicKey: CryptoKey;
  }): Promise<{ encryptedData: Uint8Array; encryptedKey: Uint8Array; iv: Uint8Array }>;

  hybridDecrypt(params: {
    encryptedData: Uint8Array;
    encryptedKey: Uint8Array;
    iv: Uint8Array;
    rsaPrivateKey: CryptoKey;
  }): Promise<Uint8Array>;
}
```

### 4.2 密钥仓库接口

```typescript
interface KeyStoreEntry {
  id: string;
  namespace: string;
  alias: string;
  type: 'AES' | 'RSA-public' | 'RSA-private' | 'RSA-keypair' | 'Ed25519-public' | 'Ed25519-private' | 'ECDSA-public' | 'ECDSA-private';
  algorithm: string;
  createdAt: number;
  encryptedData: Uint8Array;
  iv: Uint8Array;
  salt: Uint8Array;
}

interface KeyStoreDB {
  namespaces: string[];
  entries: KeyStoreEntry[];
}
```

### 4.3 审计日志接口

```typescript
interface AuditEntry {
  id: string;
  timestamp: number;
  operation: 'encrypt' | 'decrypt' | 'sign' | 'verify' | 'hash' | 'keygen' | 'import' | 'export' | 'certgen' | 'lock' | 'unlock';
  algorithm: string;
  inputSummary: string;
  resultStatus: 'success' | 'failure';
  errorMessage?: string;
}
```

## 5. 无服务端架构

不涉及后端服务，所有数据存储在浏览器 IndexedDB 中。

## 6. 数据模型

### 6.1 数据模型定义

```mermaid
erDiagram
    Namespace ||--o{ KeyEntry : contains
    Namespace {
        string id PK
        string name
        number createdAt
    }
    KeyEntry {
        string id PK
        string namespaceId FK
        string alias
        string type
        string algorithm
        binary encryptedData
        binary iv
        binary salt
        number createdAt
    }
    AuditLog {
        string id PK
        number timestamp
        string operation
        string algorithm
        string inputSummary
        string resultStatus
        string errorMessage
    }
    Settings {
        string id PK
        string lockTimeout
        string defaultEncoding
        string theme
    }
```

### 6.2 IndexedDB 存储结构

- **数据库名称**：`cryptovault-db`
- **版本**：1
- **对象存储**：
  - `namespaces`：keyPath = `id`，索引 = `name`
  - `keys`：keyPath = `id`，索引 = `namespaceId`, `alias`, `type`
  - `audit`：keyPath = `id`，索引 = `timestamp`, `operation`, `resultStatus`
  - `settings`：keyPath = `id`
