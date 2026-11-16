# IntelliJ IDEA 导入与运行指南

> 面向本项目的双模块结构（后端 Maven + 前端 npm），照做即可在 IDEA 里打开并启动。
> 项目已内置 `.run/` 运行配置，导入后右上角直接出现两个启动按钮。

---

## 〇、先说结论（最快路径）

1. IDEA：`File → Open` → 选项目根目录 `D:\Dev\sky-log-platform`
2. 弹窗问「是否信任 Maven 项目 / 加载 Maven 依赖」→ **Trust / 自动加载**
3. 等 Maven 依赖下载完（右下角进度条走完）
4. 右上角运行配置下拉框选 **「后端 Spring Boot」** → 点 ▶
5. 再选 **「前端 Vite Dev」** → 点 ▶
6. 浏览器打开 <http://localhost:5173>，账号 `admin` / `admin123`

如果 .run 配置没自动出现，按下面「出问题怎么办」一节手动建，30 秒搞定。

---

## 一、环境准备（你机器上已确认齐全）

| 组件 | 版本 | 位置 | 状态 |
|---|---|---|---|
| JDK | 17 (Corretto 17.0.20) | `D:\jdk17` | ✅ |
| IntelliJ IDEA | 2026.1.2 | `D:\Program Files\JetBrains\...` | ✅ |
| Maven | 3.9.16 | `D:\apache-maven-3.9.16` | ✅ |
| Node.js | 22.22.2 | `D:\nodejs` | ✅ |
| npm | 10.9.7 | `D:\nodejs\npm` | ✅ |

前端依赖 `frontend/node_modules` 已安装，无需重新 `npm install`。

---

## 二、导入项目

### 步骤 1：打开项目根目录

```
File  →  Open...  →  选择 D:\Dev\sky-log-platform  →  Open
```

> ⚠️ **选项目根目录，不要选 backend 或 frontend 子目录**。
> 根目录同时包含后端 `pom.xml` 和前端 `package.json`，IDEA 才能同时识别两个模块。

### 步骤 2：信任并加载 Maven

首次打开会弹出提示：

- `This project contains Maven projects...` → 点 **Auto Load / Trust Project**
- 若没弹，右侧边栏找 **Maven** 标签 → 顶部点刷新按钮（ ⟳ Reload All Maven Projects ）

等依赖下载完成（右下角进度条消失）。国内网络慢的话，Maven 会用本地仓库 `C:\Users\DELL\.m2\repository`，大部分依赖已经缓存过了。

### 步骤 3：确认 JDK 17

```
File → Project Structure (Ctrl+Alt+Shift+S) → Project
  → SDK: 选 17 (如果显示 <No SDK>，点 Add SDK → JDK → 选 D:\jdk17)
  → Project language level: 17
```

### 步骤 4：开启 Lombok 注解处理（重要）

后端用了 Lombok 的 `@Data`、`@Slf4j` 等注解，IDEA 不开启注解处理会报「找不到 getter/setter」的红色错误：

```
File → Settings → Build, Execution, Deployment → Compiler → Annotation Processors
  → 勾选 "Enable annotation processing"
```

---

## 三、启动后端

### 方式 A：用内置运行配置（推荐）

项目已带 `.run/后端 Spring Boot.run.xml`，右上角运行配置下拉框里应该能看到 **「后端 Spring Boot」**。选中后点 ▶。

看到控制台打印下面这行，就是启动成功：

```
Tomcat started on port 8080 (http) with context path '/'
Started SkyLogApplication in X seconds
```

### 方式 B：手动运行主类（若 .run 配置没出现）

1. 左侧项目树展开：`backend → src → main → java → cn.skylog`
2. 右键 **`SkyLogApplication`** → **Run 'SkyLogApplication.main()'**
3. 同样看到 `Started SkyLogApplication` 即成功

> 后端**默认端口就是 8080**，不需要加任何 VM 参数或环境变量。

验证：浏览器打开 <http://localhost:8080/doc.html> 能看到接口文档即 OK。

---

## 四、启动前端

### 方式 A：用内置运行配置

右上角运行配置下拉框选 **「前端 Vite Dev」** → 点 ▶。

控制台出现：

```
VITE v5.4.21  ready in XXXX ms
➜  Local:   http://localhost:5173/
```

### 方式 B：用 IDEA 内置 Terminal

底部打开 Terminal（`Alt+F12`）:

```bash
cd frontend
npm run dev
```

> 若提示 `npm 不是内部或外部命令`：
> `Settings → Languages & Frameworks → Node.js and NPM` → Node interpreter 选 `D:\nodejs\node.exe`。

### 验证前后端联通

浏览器打开 <http://localhost:5173>，用 `admin` / `admin123` 登录。
能登录、能看到概览数据，说明 Vite 代理（5173 → 8080）工作正常。

---

## 五、端口说明（已统一，不用改）

| 组件 | 端口 | 配置位置 |
|---|---|---|
| 后端 Spring Boot | **8080** | `backend/src/main/resources/application.yml` 的 `server.port` |
| 前端 Vite | **5173** | `frontend/package.json` 的 `dev` 脚本默认 |
| 前端→后端代理 | → **8080** | `frontend/.env.local` 的 `VITE_PROXY_TARGET` |

三者已经对齐。如果你手动把后端改成了别的端口，只需改 `frontend/.env.local` 里 `VITE_PROXY_TARGET` 一处，重启前端即可。

---

## 六、出问题怎么办

### Q1：右上角没有「后端 Spring Boot」/「前端 Vite Dev」下拉项

`.run/` 目录里的两个 XML 是 IDEA 的项目级运行配置，正常情况下打开项目会自动加载。
若没加载：

- 后端：按上面「方式 B」右键主类 Run 一次，IDEA 会自动生成配置
- 前端：按上面「方式 B」用 Terminal 启动，效果完全一样

### Q2：后端报 `Port 8080 already in use`

说明 8080 被别的程序占了。先关掉：

```bash
# 查占用
netstat -ano | findstr ":8080"
# 结束进程（把 12345 换成实际 PID）
taskkill /PID 12345 /F
```

（项目根目录的 `stop.bat` 也能一键停掉本项目的服务。）

### Q3：后端编译报红色错误「Cannot resolve symbol」

- 确认 Maven 依赖加载完（Maven 面板点 Reload All）
- 确认已开启 Lombok 注解处理（见二-4）
- `Build → Rebuild Project`

### Q4：前端页面能开，但登录后「系统繁忙」/ 数据为空

多半是前端代理没连上后端：

1. 确认后端确实跑在 8080（看控制台或访问 `http://localhost:8080/doc.html`）
2. 确认 `frontend/.env.local` 里 `VITE_PROXY_TARGET=http://127.0.0.1:8080`
3. 改完 .env.local 后**必须重启前端**（Vite 不热更新环境变量）

### Q5：想用命令行一键启动（不用 IDEA）

双击项目根目录的 **`start.bat`**，会自动起前后端并打开浏览器；
用 **`stop.bat`** 一键停止。

---

## 七、两个配置文件的含义（供参考）

`.run/后端 Spring Boot.run.xml`
- `type=SpringBootApplicationConfigurationType`：告诉 IDEA 用 Spring Boot 方式启动
- `SPRING_BOOT_MAIN_CLASS=cn.skylog.SkyLogApplication`：主类
- `ALTERNATIVE_JRE_PATH=D:\jdk17`：显式指定 JDK 17

`.run/前端 Vite Dev.run.xml`
- `type=js.build_tools.npm`：IDEA 的 npm 运行配置
- `command=run` + `script=dev`：等价于命令行 `npm run dev`
- `node-interpreter=D:\nodejs\node.exe`：显式指定系统 Node，避免依赖 IDEA 全局配置
