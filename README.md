# openride-site

[openride](https://github.com/PathGao/openride) 开源码表的产品体验网站：https://pathgao.github.io/openride-site/

首屏是一台 3D 码表（外壳 v4 草案），屏幕和下巴光带由浏览器里运行的真固件驱动（openride 的 `firmware/ui` 和 `firmware/core` 用 Emscripten 编成 WebAssembly）。各节平铺：外壳草案、三区光边、骑行模型、心情件两款设计、地图、数据、插件、全部页面、App、下一阶段、试玩（整台码表正面，四个侧键旁就是按钮）、3D 模型（v4 外壳和各块电路板）。光边、插件、骑行模型的换挡小图、试玩都是同一个 3D 模型，光从光带本身发出。左侧悬浮目录随滚动高亮（窄屏收进页头的「目录」按钮）。

## 目录

| 路径 | 是什么 |
|---|---|
| `site/` | 网站本身，GitHub Pages 原样发布这个目录 |
| `site/gen/` | 生成的文件，不手改：固件 WebAssembly、电路板 GLB（主板、两块屏转接板、开发板桥接板）、交互式 BOM、模拟器截图、App 截图、光边动画定义、码表渲染图 `render/`（首屏海报、配件联动示意里光带四种状态的码表正面、把堵和车把，2x，加 `renders.json` 记码表正面图里屏幕的位置和把堵端面位置）、`manifest.json`（来源提交） |
| `wasm/` | 浏览器版固件的入口 `web_main.c` 和 CMake 工程，编译 openride 的源码，不复制 |
| `site/img/` | 外壳 v4 草案：平面图（正面、正面空白心情件、右侧、背面，`front-v4.json` 记屏幕、侧键和心情件的位置）由 `scripts/v4drawings.py` 导出（`python scripts/v4drawings.py site/img`）；3D 外观模型 `shell-v4.glb` 由 `scripts/v4glb.py` 用 CadQuery 生成（`. ../openride/.toolchain/env.sh && "$CAD_VENV/Scripts/python" scripts/v4glb.py site/img/shell-v4.glb`，部件名见脚本开头，页面按名字取）。两个脚本的尺寸都只从 openride-notes 里的 `enclosure-v3/v4/v4.py` 读，不在旁边时用 `V4_DIR=` 指定；不归 `gen.sh` 管；`og-front-v4.png` 是分享卡片图（同一张正面图带一张数据页截图）。新外壳定稿后整套替换 |
| `scripts/gen.sh` | 从一个 openride 检出重新生成 `site/gen/` |
| `scripts/render.mjs`、`render.html` | 用无头 Chrome 或 Edge 从 `site/img/shell-v4.glb` 渲出首屏海报（3D 加载前显示）和配件联动示意里的码表，以及把堵图。换了 GLB 要重跑：`node scripts/render.mjs .` |
| `scripts/serve.py` | 本地预览（不缓存） |

## 重新生成

工具都在 openride 的 `.toolchain/` 里，`gen.sh` 会自己读 `.toolchain/env.sh`（默认找旁边的 `../openride`，别处用 `OPENRIDE_TOOLCHAIN=` 指定）。用到的：

| 步骤 | 需要 |
|---|---|
| 全部 | node，openride 检出里有 `docs/design/light-animations.json`、`android/screenshots/`（App 截图，见 openride docs/ANDROID.md；目录里的 PNG 全部取用） |
| `shots` | clang、cmake、ninja、SDL2（`.toolchain`）：用这个检出编出模拟器，截图写进 `build/shots/`，不动 openride 的工作区。`SKIP=shots` 时改用检出里提交的 `firmware/sim/screenshots/` |
| `wasm` | `$EMSDK`（Emscripten）、cmake、ninja、`.toolchain/sifli/SiFli-SDK`（LVGL 和 cJSON）、`.toolchain/maps/macau.map` |
| `board` | KiCad 9（`kicad-cli` 和自带的 Python）、`$IBOM_DIR`（InteractiveHtmlBom） |
| `render` | Chrome 或 Edge（`CHROME=<路径>` 指定），能联网取 three.js，`site/img/shell-v4.glb` |

```sh
OPENRIDE=../openride-wt/integrate scripts/gen.sh      # 全部（固件、截图、外壳、海报都按这个检出重做）
SKIP="wasm board" OPENRIDE=... scripts/gen.sh          # 跳过某几步，上次生成的结果留着
APP_SHOTS=../app-shots OPENRIDE=... scripts/gen.sh     # 换一批 App 截图
python scripts/serve.py                                # http://127.0.0.1:8737/
```

`manifest.json` 记下来源提交。`v4glb.py` 导出后核对 GLB 里的部件和脚本列的一致；拆开动画按各部件前后顺序自动排开，加减部件不用改页面代码。页面按名字取截图、按截图自身尺寸排版，固件界面重做后重跑 `gen.sh` 即可。同一提交重跑，`fw.*` 和 `manifest.json` 不变；`mainboard.glb` 每次导出略有不同，是 kicad-cli 的行为。

生成后提交 `site/gen/`，推到 `main` 就由 `.github/workflows/pages.yml` 部署。部署前 `scripts/stamp.mjs` 把 `index.html` 里的 `__V__` 换成提交号，页面加载的样式、脚本、`gen/` 下的文件都带 `?v=<提交号>`，部署后普通刷新就拿到新内容，不会用浏览器缓存里上一版的 `manifest.json` 去取已经删掉的图（`site/js/ver.js`）（仓库设置里 Pages 的来源选 GitHub Actions）。

## 视觉与动效

配色跟随码表（openride `docs/design/visual.md`）：深色段是夜间 B（深石板 `#0E1114`、圆角块 `#1A2026`、橙色读数 `#FF9A2E`），浅色段是白天 C（白底、细线、整格铺七级区间色）。橙色 `#FF8A00` 只用在「路」和主操作上。色值集中在 `site/css/site.css` 开头的 `:root`、`.night`、`.day`。

动效用 Motion（motion.dev，MIT，从 jsDelivr 按固定版本加载）：只有进入视口时的轻微出场（`inView` + `animate`），没有固定舞台和滚动驱动的长动画。首屏入场用 CSS 动画，不等脚本。系统开了「减少动态效果」时不做出场动画。心情件两款设计（复古、赛博朋克）在 `site/js/mood.js` 里用 canvas 画，同一张图既印在 v4 草案正面图的心情件上，也是页面上的平面图。

## 许可

本仓库代码 Apache-2.0。`site/gen/` 里的第三方内容：地图数据 © OpenStreetMap 贡献者（ODbL），地图包来自 Mapsforge 项目；码表字体 Noto Sans SC、Roboto Condensed（SIL OFL 1.1）；`ibom.html` 由 InteractiveHtmlBom 生成（MIT）；页面从 jsDelivr 加载 three.js（MIT）和 Motion（MIT）。
