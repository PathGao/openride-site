# openride-site

[openride](https://github.com/PathGao/openride) 开源码表的产品体验网站：https://pathgao.github.io/openride-site/

首屏是一台 3D 码表，屏幕和光边由浏览器里运行的真固件驱动（openride 的 `firmware/ui` 和 `firmware/core` 用 Emscripten 编成 WebAssembly）。往下滚是一段滚动叙事：机身转身、拆开，三区光边逐项演示，骑行模型骑过一段爬坡，心情件换色，之后是地图、数据、插件、Next Stage 和试玩。

## 目录

| 路径 | 是什么 |
|---|---|
| `site/` | 网站本身，GitHub Pages 原样发布这个目录 |
| `site/gen/` | 生成的文件，不手改：固件 WebAssembly、两种外壳（2.8 寸、3.5 寸）和主板 GLB、交互式 BOM、模拟器截图、App 截图、光边动画定义、首屏海报 `poster-35.webp`、`manifest.json`（来源提交） |
| `wasm/` | 浏览器版固件的入口 `web_main.c` 和 CMake 工程，编译 openride 的源码，不复制 |
| `scripts/gen.sh` | 从一个 openride 检出重新生成 `site/gen/` |
| `scripts/poster.mjs`、`poster.html` | 用无头 Chrome 或 Edge 把首屏 3D 的第一帧渲成海报，three.js 和固件加载完之前先显示它 |
| `scripts/serve.py` | 本地预览（不缓存） |

## 重新生成

工具都在 openride 的 `.toolchain/` 里，`gen.sh` 会自己读 `.toolchain/env.sh`（默认找旁边的 `../openride`，别处用 `OPENRIDE_TOOLCHAIN=` 指定）。用到的：

| 步骤 | 需要 |
|---|---|
| 全部 | node，openride 检出里有 `docs/design/light-animations.json`、`android/screenshots/`（App 截图，见 openride docs/ANDROID.md；目录里的 PNG 全部取用） |
| 外壳 | 外壳 GLB 是构建产物，不在 openride 仓库里。默认取检出里的 `hardware/enclosure/out/28/assembly.glb` 和 `35/assembly.glb`，没有就先跑 openride 的 `bash hardware/enclosure/build.sh`（CadQuery，几分钟）。也可以用 `ENCLOSURE=<目录>` 指定别处（比如 hw-v* Release 附件，按 `28/assembly.glb`、`35/assembly.glb` 放好）。都找不到时报错并说明这两条路 |
| `shots` | clang、cmake、ninja、SDL2（`.toolchain`）：用这个检出编出模拟器，截图写进 `build/shots/`，不动 openride 的工作区。`SKIP=shots` 时改用检出里提交的 `firmware/sim/screenshots/` |
| `wasm` | `$EMSDK`（Emscripten）、cmake、ninja、`.toolchain/sifli/SiFli-SDK`（LVGL 和 cJSON）、`.toolchain/maps/macau.map` |
| `board` | KiCad 9（`kicad-cli` 和自带的 Python）、`$IBOM_DIR`（InteractiveHtmlBom） |
| `poster` | Chrome 或 Edge（`CHROME=<路径>` 指定），能联网取 three.js |

```sh
OPENRIDE=../openride-wt/integrate scripts/gen.sh      # 全部（固件、截图、外壳、海报都按这个检出重做）
SKIP="wasm board" OPENRIDE=... scripts/gen.sh          # 跳过某几步，上次生成的结果留着
ENCLOSURE=../new-shell/out OPENRIDE=... scripts/gen.sh  # 换一套外壳 GLB（新外壳出图后）
APP_SHOTS=../app-shots OPENRIDE=... scripts/gen.sh     # 换一批 App 截图
python scripts/serve.py                                # http://127.0.0.1:8737/
```

`manifest.json` 记下来源提交，并检查两个外壳模型里都还有页面必需的部件（`light_block`、`nameplate`、`screen`），缺了就失败；其余部件可有可无，拆开动画按各部件前后顺序自动排开，新外壳不用改页面代码。页面按名字取截图、按截图自身尺寸排版，固件界面重做后重跑 `gen.sh` 即可。同一提交重跑，`fw.*` 和 `manifest.json` 不变；`mainboard.glb` 每次导出略有不同，是 kicad-cli 的行为。

生成后提交 `site/gen/`，推到 `main` 就由 `.github/workflows/pages.yml` 部署（仓库设置里 Pages 的来源选 GitHub Actions）。

## 视觉与动效

配色跟随码表（openride `docs/design/visual.md`）：深色段是夜间 B（深石板 `#0E1114`、圆角块 `#1A2026`、橙色读数 `#FF9A2E`），浅色段是白天 C（白底、细线、整格铺七级区间色）。橙色 `#FF8A00` 只用在「路」和主操作上。色值集中在 `site/css/site.css` 开头的 `:root`、`.night`、`.day`。

动效用 Motion（motion.dev，MIT，从 jsDelivr 按固定版本加载）：`scroll` 驱动固定舞台的场景（首屏转身拆开、光边五步、爬坡、心情件换色），`inView` 让各区块出场一次，`animate` 做淡入。首屏入场用 CSS 动画，不等脚本。系统开了「减少动态效果」时不固定舞台、不做滚动动画，每个场景排成普通区块，步骤可点。

## 许可

本仓库代码 Apache-2.0。`site/gen/` 里的第三方内容：地图数据 © OpenStreetMap 贡献者（ODbL），地图包来自 Mapsforge 项目；码表字体 Noto Sans SC、Roboto Condensed（SIL OFL 1.1）；`ibom.html` 由 InteractiveHtmlBom 生成（MIT）；页面从 jsDelivr 加载 three.js（MIT）和 Motion（MIT）。
