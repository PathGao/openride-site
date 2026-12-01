# openride-site

[openride](https://github.com/PathGao/openride) 开源码表的产品体验网站：https://pathgao.github.io/openride-site/

首屏是一台 3D 码表，屏幕和光边由浏览器里运行的真固件驱动（openride 的 `firmware/ui` 和 `firmware/core` 用 Emscripten 编成 WebAssembly）。

## 目录

| 路径 | 是什么 |
|---|---|
| `site/` | 网站本身，GitHub Pages 原样发布这个目录 |
| `site/gen/` | 生成的文件，不手改：固件 WebAssembly、外壳和主板 GLB、交互式 BOM、模拟器截图、App 截图、光边动画定义、`manifest.json`（来源提交） |
| `wasm/` | 浏览器版固件的入口 `web_main.c` 和 CMake 工程，编译 openride 的源码，不复制 |
| `scripts/gen.sh` | 从一个 openride 检出重新生成 `site/gen/` |
| `scripts/app_shots.sh` | 起一个自己的只读模拟器，截安卓 App 的页面 |
| `scripts/serve.py` | 本地预览（不缓存） |

## 重新生成

需要 openride 的工具链（`openride/.toolchain/env.sh`）：KiCad 9、InteractiveHtmlBom、Emscripten、cmake、ninja、node、安卓模拟器。

```sh
OPENRIDE=../openride-wt/integrate scripts/gen.sh      # 全部，App 截图要几分钟
SKIP="app board" OPENRIDE=... scripts/gen.sh           # 跳过某几步
python scripts/serve.py                                # http://127.0.0.1:8737/
```

生成后提交 `site/gen/`，推到 `main` 就由 `.github/workflows/pages.yml` 部署。

## 许可

本仓库代码 Apache-2.0。`site/gen/` 里的第三方内容：地图数据 © OpenStreetMap 贡献者（ODbL），地图包来自 Mapsforge 项目；码表字体 Noto Sans SC、Roboto Condensed（SIL OFL 1.1）；`ibom.html` 由 InteractiveHtmlBom 生成（MIT）；页面从 jsDelivr 加载 three.js（MIT）。
