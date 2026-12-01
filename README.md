# openride-site

[openride](https://github.com/PathGao/openride) 开源码表的产品体验网站：https://pathgao.github.io/openride-site/

首屏是一台 3D 码表，屏幕和光边由浏览器里运行的真固件驱动（openride 的 `firmware/ui` 和 `firmware/core` 用 Emscripten 编成 WebAssembly）。

## 目录

| 路径 | 是什么 |
|---|---|
| `site/` | 网站本身，GitHub Pages 原样发布这个目录 |
| `site/gen/` | 生成的文件，不手改：固件 WebAssembly、两种外壳（2.8 寸、3.5 寸）和主板 GLB、交互式 BOM、模拟器截图、App 截图、光边动画定义、`manifest.json`（来源提交） |
| `wasm/` | 浏览器版固件的入口 `web_main.c` 和 CMake 工程，编译 openride 的源码，不复制 |
| `scripts/gen.sh` | 从一个 openride 检出重新生成 `site/gen/` |
| `scripts/serve.py` | 本地预览（不缓存） |

## 重新生成

工具都在 openride 的 `.toolchain/` 里，`gen.sh` 会自己读 `.toolchain/env.sh`（默认找旁边的 `../openride`，别处用 `OPENRIDE_TOOLCHAIN=` 指定）。用到的：

| 步骤 | 需要 |
|---|---|
| 全部 | node，openride 检出里有 `docs/design/light-animations.json`、`hardware/enclosure/out/28/assembly.glb` 和 `out/35/assembly.glb`（`hardware/enclosure/build.sh` 生成）、`firmware/sim/screenshots/`（模拟器 `--target screenshots`，见 openride docs/FIRMWARE.md）、`android/screenshots/`（App 截图，见 openride docs/ANDROID.md） |
| `wasm` | `$EMSDK`（Emscripten）、cmake、ninja、`.toolchain/sifli/SiFli-SDK`（LVGL 和 cJSON）、`.toolchain/maps/macau.map` |
| `board` | KiCad 9（`kicad-cli` 和自带的 Python）、`$IBOM_DIR`（InteractiveHtmlBom） |

```sh
OPENRIDE=../openride-wt/integrate scripts/gen.sh      # 全部
SKIP="wasm board" OPENRIDE=... scripts/gen.sh          # 跳过某几步，上次生成的结果留着
python scripts/serve.py                                # http://127.0.0.1:8737/
```

`manifest.json` 记下来源提交，并检查两个外壳模型里都还有页面要驱动的部件（`front_shell`、`light_block`、`screen` 等），缺了就失败。同一提交重跑，`fw.*` 和 `manifest.json` 不变；`mainboard.glb` 每次导出略有不同，是 kicad-cli 的行为。

生成后提交 `site/gen/`，推到 `main` 就由 `.github/workflows/pages.yml` 部署（仓库设置里 Pages 的来源选 GitHub Actions）。

## 配色

页面配色取 openride `docs/design/visual.md` 的方向 A（导航橙）：深色底用码表夜间色和 App 深色主题的灰，橙色 `#FF8A00` 只用在主操作和强调上，蓝色 `#5AA2FF` 表示「你」。色值集中在 `site/css/site.css` 开头的 `:root`。

## 许可

本仓库代码 Apache-2.0。`site/gen/` 里的第三方内容：地图数据 © OpenStreetMap 贡献者（ODbL），地图包来自 Mapsforge 项目；码表字体 Noto Sans SC、Roboto Condensed（SIL OFL 1.1）；`ibom.html` 由 InteractiveHtmlBom 生成（MIT）；页面从 jsDelivr 加载 three.js（MIT）。
