# 时光小屋

一座山湖边的积木小屋。点亮门灯，为小屋取一个名字，然后走进书房。可以在桌上写日记、浏览书柜、摆弄唱片机，也可以留在门廊看星星。

## 直接体验

在 [Releases](https://github.com/zjun96472-blip/timecabin/releases/tag/v1.0.0) 下载 **TimeCabin-I6G2SVOG-Windows-x64.zip**，完整解压后双击 **Start.cmd**。压缩包内有 Windows x64 版 Node.js 和预先构建的网页，不需要安装开发环境。请使用启用 WebGL 2 的 Chrome 或 Edge。

浏览器会自动打开 [本地小屋](http://127.0.0.1:47653/)。首次打开可点「点亮第一盏灯」或「跳过序章」，填写称呼，设置至少 12 个字符的口令。看到开门提示时按 F。以后回到门口按 F 使用钥匙，再按提示进入。按 V 切换视角，使用 WASD 移动。保持启动窗口开启，退出时按 Ctrl+C。

账号和文字记录保存在本机的 `%LOCALAPPDATA%\TimeCabinShare\I6G2SVOG`，部分偏好和聊天记录由当前浏览器保存。请保管好口令和数据目录。分享给下一位使用者时请转发原始压缩包。

## 运行与修改源码

使用 Node.js 22 或 24。在仓库根目录执行以下命令，可直接加载可编辑的前端文件。

```sh
node start.cjs --source
```

在浏览器打开 http://127.0.0.1:47653/ 。用环境变量 `TIMECABIN_PORT` 更改端口，或用 `TIMECABIN_HOME` 指定独立存档目录。首次测试建议使用新目录。

要重建线上版本，执行以下命令。

```sh
npm ci --prefix deploy
node deploy/build.cjs
node verify.cjs
node start.cjs
```

`verify.cjs` 按 `production.sha256` 核对 11 个公开发布文件以及 9 份 gzip 副本。修改源码后，构建结果会与基线不同，开发期间请用 `--source` 启动。如果需要在本地测试修改后的构建，请在单独配置数据目录后使用 `server.cjs` 和 `CABIN_WEB_DIR`。

## 文件与版本

- 公开前端对应 2026 年 12 月 26 日核对的生产入口 `vault-I6G2SVOG.js`。首页、脚本、样式、三维模型和引擎的 SHA-256 均与当日线上文件一致。
- `vault.js`、`firstlight.js` 和 `porch.js` 负责入口和门廊，`app.js`、`world.js` 负责书房和交互。
- `assets/study.glb` 是运行时书房。可编辑工程为 `art/Midnight.blend` 与 `art/Alpine.blend`。贴图在 `art/maps`。在副本中使用 Blender 4.5 的后台模式运行 `art/build.py` 或 `art/alpine.py` 可重新生成对应场景，脚本会写入模型和工程。可选的 `art/textures.py` 需要 Pillow、NumPy 和 Windows 字体。
- Node 服务来自对应的本地源码备份。生产服务器私有代码未逐字节核对。部署示例使用占位域名，未包含生产账号、日记、附件、密钥、证书或真实存档。页面内置的示例文字保留。
- 本地启动器只监听回环地址，使用独立目录。云盘附件需要另行配置自己的 123 云盘，模型对话需要另行配置本机 Ollama。实时天气需要联网。启动器默认不继承原来的服务配置，也不会启动模型服务。
- 引擎及后处理许可保存在 `vendor`，字体许可在 `assets/firstlight-OFL.txt`。Windows 分享包另附 Node.js 许可。
