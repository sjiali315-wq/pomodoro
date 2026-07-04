# package-lock.json 结构与逻辑详解

> 自动生成时间：`npm install` 时
> 文件位置：`/Users/jiali/pomodoro/package-lock.json`（4113 行，323 个包）
> 核心作用：**锁定所有依赖的精确版本**，保证每次 `npm install` 安装的依赖树完全一致

---

## 一、顶层结构

```jsonc
{
  "name": "pomodoro-timer",        // 项目名，从 package.json 继承
  "version": "1.0.0",              // 项目版本
  "lockfileVersion": 3,            // 锁文件版本号（npm v7+ 使用 v3）
  "requires": true,                // 表示需要解析依赖关系
  "packages": { /* ... 见下方 */ } // 依赖包的详细信息（核心）
}
```

### `lockfileVersion` 的三个版本

| 版本 | npm 版本 | 特点 |
|------|----------|------|
| **1** | npm v5/v6 | 旧格式，使用 `dependencies` 字段 |
| **2** | npm v7 过渡 | 兼容层 |
| **3** | npm v7+（当前） | 使用 `packages` 字段，更完整、更高效 |

---

## 二、核心主体：`packages` 字段（第 6～4113 行）

`packages` 是一个巨大对象，包含了**所有依赖包**的完整信息。每个 key 是一个包路径，value 是它的元数据。

### 2.1 根包（第 7-14 行）

```
"": {
  "name": "pomodoro-timer",
  "version": "1.0.0",
  "devDependencies": {
    "electron": "^30.0.0",
    "electron-builder": "^24.0.0"
  }
}
```

- key 为 `""` 空字符串，表示**项目本身（根包）**
- `devDependencies` 仅列出**直接依赖**（我们写在 `package.json` 里的）
- 版本号前面的 `^` 表示"兼容版本"（见下方语义化版本）

### 2.2 依赖包（如第 15 行起）

```jsonc
"node_modules/@develar/schema-utils": {
  "version": "2.6.5",              // 实际安装的精确版本
  "resolved": "https://registry.npmjs.org/...", // 下载来源 URL
  "integrity": "sha512-...",       // SHA-512 完整性校验哈希
  "dev": true,                     // 属于 devDependencies
  "license": "MIT",                // 开源协议
  "dependencies": {                // 该包自身的依赖
    "ajv": "^6.12.0",
    "ajv-keywords": "^3.4.1"
  },
  "engines": {                     // 要求的 Node.js 版本
    "node": ">= 8.9.0"
  }
}
```

> 注意：这里的 `dependencies` 是**该包自己的依赖声明**，不是 `package.json` 里的。

---

## 三、关键字段详解

### `version` — 精确版本号

```jsonc
"version": "2.6.5"
```

这是实际安装的版本，不是范围。`package.json` 里写 `"^2.6.0"`，但 lock 文件记录的是最终解析出的 `2.6.5`。

### `resolved` — 下载地址

```jsonc
"resolved": "https://registry.npmjs.org/@develar/schema-utils/-/schema-utils-2.6.5.tgz"
```

告诉 npm 从哪里下载这个包。如果使用淘宝镜像，这里会是 `https://registry.npmmirror.com/...`。

### `integrity` — 完整性校验

```jsonc
"integrity": "sha512-0cp4PsWQ/9avqTVMCtZ+GirikIA36ikvjtHweU4/j8yLtgObI0+JUPhYFScgwlteveGB1rt3Cm8UhN04XayDig=="
```

格式：`哈希算法-哈希值`
- `sha512` 是算法名
- 后面的 Base64 字符串是实际的哈希值
- `npm install` 时会验证下载文件的哈希是否匹配，防止篡改

### `dev: true` — 开发依赖标记

```jsonc
"dev": true
```

表示该包只在开发时需要（比如 electron、electron-builder），不会打包到最终发布版本中。

### `optional: true` — 可选依赖

```jsonc
"optional": true
```

如 `@pkgjs/parseargs` 等包。表示安装失败不会导致整个 `npm install` 报错。

### `peer: true` — 对等依赖

```jsonc
"peer": true
```

如 `archiver` 对 `electron-builder` 来说是对等依赖。需要在宿主项目中手动安装。

### `funding` — 资助信息

```jsonc
"funding": {
  "type": "opencollective",
  "url": "https://opencollective.com/webpack"
}
```

运行 `npm fund` 时会展示这些信息。

### `bin` — 可执行文件

```jsonc
"bin": {
  "asar": "bin/asar.js",
  "electron-osx-flat": "bin/electron-osx-flat.js"
}
```

这些包提供了命令行工具。npm 会在 `node_modules/.bin/` 下创建对应的符号链接。

---

## 四、依赖树结构

### 4.1 扁平化依赖图（npm 的哲学）

npm 会尽可能把依赖"拍平"（hoisting）。比如：

```
项目
├── electron@30.x
│   ├── @electron/get@2.0.3
│   │   ├── debug@4.1.13
│   │   ├── got@11.8.5
│   │   └── semver@6.3.1
│   └── ...
└── electron-builder@24.x
    ├── app-builder-lib@24.13.3
    │   ├── semver@7.8.5        ← 和 electron 用的 semver 版本不同！
    │   └── ...
    └── builder-util@24.13.1
```

### 4.2 子路径依赖（多版本共存）

当两个包需要同一依赖的**不同版本**时，npm 会在子目录下保留另一个版本：

```jsonc
// 顶层（被多个包共用）
"node_modules/semver": { "version": "6.3.1" }

// app-builder-lib 需要 semver@7.x，但顶层已经是 6.x，所以放在它自己的 node_modules 下
"node_modules/app-builder-lib/node_modules/semver": { "version": "7.8.5" }
```

这就是 `node_modules/X/node_modules/Y` 这种路径出现的原因——**版本冲突时的降级方案**。

### 4.3 嵌套结构的例子

我们在文件中可以看到大量这类子路径：

| 路径 | 说明 |
|------|------|
| `node_modules/@electron/asar/node_modules/brace-expansion` | asar 专用的 brace-expansion v1 |
| `node_modules/@electron/asar/node_modules/minimatch` | asar 专用的 minimatch v3 |
| `node_modules/@electron/universal/node_modules/brace-expansion` | universal 也用了 v1 |
| `node_modules/config-file-ts/node_modules/glob` | 单独的 glob v10 |
| `node_modules/config-file-ts/node_modules/minimatch` | 单独的 minimatch v9 |
| `node_modules/builder-util/node_modules/fs-extra` | builder-util 的 fs-extra v10 |

---

## 五、映射关系：`packages` vs `dependencies`

在 `lockfileVersion: 3` 中，npm 主要使用 `packages`。但实际上文件中还有一个隐藏的 `dependencies` 字段（旧格式兼容），它提供了 `packages` 中路径到依赖名的反向映射。

**节点包中的子依赖嵌套层级：**

| 包名 | 父包 | 嵌套原因 |
|------|------|----------|
| `brace-expansion@1.1.15` | `@electron/asar` | asar 需要 v1，其他包用 v2 |
| `minimatch@3.1.5` | `@electron/asar` | asar 需要 v3，其他包用 v5/v9 |
| `semver@7.8.5` | `app-builder-lib` | app-builder-lib 需要 v7，顶层是 v6 |
| `fs-extra@9.1.0` | `@electron/notarize` | notarize 需要 v9 |
| `fs-extra@10.1.0` | `app-builder-lib` | app-builder-lib 需要 v10 |
| `glob@10.5.0` | `config-file-ts` | 需要 glob v10 |
| `minimatch@9.0.9` | `config-file-ts` | 需要 minimatch v9 |

---

## 六、从 `package.json` 到 `package-lock.json` 的流程

```
你的 package.json
    │  声明：electron: "^30.0.0"
    │
    ▼
npm 查询 registry.npmjs.org
    │  得到所有满足 ^30.0.0 的版本：30.0.0, 30.0.1, ..., 30.x.x
    │  选择最新的：30.x.x（实际版本）
    │
    ▼
npm 下载 electron@30.x.x
    │  读取 electron 自身的 package.json
    │  发现它依赖：@electron/get@^2.0.0, debug@^4.1.1, ...
    │
    ▼
递归解析所有子依赖
    │  重复上述过程，直到所有依赖都被解析
    │
    ▼
生成 package-lock.json
    │  将所有包名+版本+哈希+下载地址写入文件
```

---

## 七、为什么这个文件很重要

### 场景：你和同事都在跑 `npm install`

```
没有 lock 文件：
  你 → npm install → electron@30.0.0（今天最新）
  同事 → npm install → electron@30.5.0（两周后最新）
  ❌ 不同的人得到不同的 node_modules

有 lock 文件：
  你 → npm install → electron@30.0.0（lock 锁定的版本）
  同事 → npm install → electron@30.0.0（和 lock 一致）
  ✅ 完全相同的依赖树
```

---

## 八、安全相关字段

### `integrity`（完整性）

```jsonc
"integrity": "sha512-0cp4PsWQ/9avqTVMCtZ+GirikIA36ikvjtHweU4/j8yLtgObI0+JUPhYFScgwlteveGB1rt3Cm8UhN04XayDig=="
```

npm 下载完包后，会用 SHA-512 计算文件哈希，和这里的值对比。不匹配则安装失败——防止**中间人攻击**或**注册表被篡改**。

### `hasShrinkwrap`

```jsonc
"_hasShrinkwrap": false
```

一些包自身携带 `npm-shrinkwrap.json`（另一种 lock 文件），npm 会读取它来确保该包的子依赖也被锁定。

---

## 九、本项目中几个重要依赖的关系图

```
pomodoro-timer (你写的项目)
├── electron@30.x.x                    ← 桌面应用框架
│   ├── @electron/get@2.0.3            ← 下载 electron 二进制
│   │   ├── got@11.8.5                 ← HTTP 请求库
│   │   ├── semver@6.3.1               ← 版本比较
│   │   └── sumchecker@3.0.1           ← 文件校验和检查
│   ├── @types/node@20.19.43           ← Node.js 类型定义
│   └── ...
│
└── electron-builder@24.x.x            ← 打包发布工具
    ├── app-builder-lib@24.13.3        ← 构建核心库
    │   ├── @electron/notarize@2.2.1   ← macOS 公证
    │   ├── @electron/osx-sign@1.0.5   ← macOS 代码签名
    │   ├── electron-publish@24.13.1   ← 发布到分发渠道
    │   ├── semver@7.8.5               ← 注意和 electron 的 6.x 版本不同！
    │   └── ...
    ├── builder-util@24.13.1           ← 构建工具
    └── config-file-ts@0.2.6           ← TS 配置文件解析
        ├── glob@10.5.0                ← 文件匹配
        └── typescript@5.x             ← TypeScript 编译器
```

---

## 十、常见操作影响

| 操作 | 对 lock 文件的影响 |
|------|-------------------|
| `npm install` | 生成/更新 lock 文件 |
| `npm install <pkg>@<version>` | 更新该包及其依赖的条目 |
| `npm update <pkg>` | 更新到满足范围的最新版本 |
| `npm uninstall <pkg>` | 移除该包及相关条目 |
| 手动删除 lock 文件 + `npm install` | 重新解析所有依赖，版本可能变化 |
| `npm ci` | 只读 lock 文件安装，更快更严格（CI 环境推荐） |

---

> 💡 **一句话总结**：`package-lock.json` 就是 `node_modules` 的"快照"——它精确记录了当前 `node_modules` 里每一个文件是谁、从哪来、哈希值是多少，确保任何人在任何时候安装都得到一模一样的结果。
