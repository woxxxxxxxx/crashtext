# CrashText

**你的界面，能放得下真实用户的名字吗？** 用 12 种文字场景、5 个宽度找出被截断的文字，再让浏览器用同一段 CSS 复测全部 60 种组合。

[**打开中文体验页 ↗**](https://woxxxxxxxx.github.io/crashtext/?lang=zh) · [浏览器扩展](https://github.com/woxxxxxxxx/crashtext/releases/latest/download/crashtext-extension.zip) · [离线单文件](https://github.com/woxxxxxxxx/crashtext/releases/latest/download/crashtext.html) · [English](README.md)

[![实测长姓名、邮箱和结账按钮，再用 CSS 复测效果](media/demo.gif)](https://woxxxxxxxx.github.io/crashtext/?example=ticket&case=name&w=360&lang=zh)

## 一段 CSS，能同时管住 60 种情况吗？

打开[这张登机牌](https://woxxxxxxxx.github.io/crashtext/?example=ticket&case=name&w=360&lang=zh)，点击「试用 CSS 修复」。姓名可以在空格处换行，长网址却可能依然放不下。

1. 点击「用 CSS 测 5 个宽度」。在这次 Chromium 实测里，第一段 CSS 让 60 种组合里的溢出项从 **33 个降到 18 个**。
2. 点击「寻找通用修复」。工具又试了长字符串断行和自适应行高。四条 CSS 声明一起用，登机牌样例的 33 项溢出全部消除。
3. 点击表格中的任意结果，查看对应宽度的修复前后对比。可复制 Markdown 贴进 GitHub，或保存 PNG。两种摘要都会省略自定义文字、选择器和 HTML 源码。

[![Chromium 实测，逐项验证登机牌的 60 种组合，溢出从 33 项降到 0 项](media/matrix.zh-CN.png)](https://woxxxxxxxx.github.io/crashtext/?example=ticket&case=name&w=360&lang=zh&fix=1&scan=5&solve=1#results)

[直接在你的浏览器复测这 60 种组合 ↗](https://woxxxxxxxx.github.io/crashtext/?example=ticket&case=name&w=360&lang=zh&fix=1&scan=5&solve=1#results)。字体和浏览器会影响结果。复杂布局可能仍需手动调整，表格会保留尚未解决的问题。

## 怎么测试自己的页面？

| 你手头有什么 | 建议用法 |
| --- | --- |
| HTML 片段、静态页面 | 进入[体验页](https://woxxxxxxxx.github.io/crashtext/?lang=zh)，点「测试自己的 HTML」，粘贴带样式的代码或选择文件。 |
| 已经打开的网页、登录后的界面 | [下载扩展](https://github.com/woxxxxxxxx/crashtext/releases/latest/download/crashtext-extension.zip)并解压。打开 `chrome://extensions`，启用开发者模式，选择「加载已解压的扩展程序」。点工具栏的 CrashText 图标，选择「选取文字」，再点要测的文字。按 Esc 还原。 |
| 本地开发站、测试站、持续集成 | 用命令行跑多个宽度，生成 HTML 和 JSON 报告。需要截图时再加 `--screenshots`。 |
| 已有 Playwright 测试 | 用 `testPage` 复用已有登录态、弹窗和操作路径。 |
| 编程助手 | 安装配套技能，或在网页上点击「复制给编程助手」。 |

网页可[下载为一个 HTML 文件](https://github.com/woxxxxxxxx/crashtext/releases/latest/download/crashtext.html)，断网也能用。导入时只保留部分静态 HTML 和 CSS，禁用脚本、跳转、图片与外部依赖。需要运行完整应用时，请用扩展或命令行。

## 命令行

需要 Node.js 20+ 和本机 Chrome 或 Edge。先用内置登机牌试跑。

```sh
npx -y github:woxxxxxxxx/crashtext#v1.1.0 --demo --widths 360 --scenarios name,email
```

测试自己的页面时，把下面的地址和选择器换成实际值。

```sh
npx -y github:woxxxxxxxx/crashtext#v1.1.0 http://localhost:3000 \
  --selector '.profile-name' --widths 320,390,768 \
  --scenarios all --out layout-results --check
```

打开 `layout-results/index.html` 查看报告，程序可以直接读取 `report.json`。每次运行指定一个新目录，避免覆盖旧结果。[完整参数及本地安装说明](GUIDE.md)

- **指定范围**。优先用 `--selector`，也可以给测试区域加 `data-crashtext`。两者都省略时，命令行默认测试前 60 个符合条件的文字元素。给无需测试的区域加 `data-crashtext-ignore`。
- **识别失败**。加上 `--check` 后，只要施压后出现新的溢出或截断，退出码就是 `1`。即使临时 CSS 试修成功，也要等源码改完并复测才算通过。退出码 `2` 表示运行失败。可能有意设计的省略号和行数限制会提示人工复核。
- **检查原始页面**。12 个场景分别与当前宽度的原页面比较。如需单独查找原来就有的问题，可指定 `--scenarios original,name,email`。

## 在 Playwright 里复用

```sh
npm install -D github:woxxxxxxxx/crashtext#v1.1.0
```

```js
import { test, expect } from '@playwright/test';
import { testPage, hasFailure } from 'crashtext/playwright';

test('账户页能完整显示长邮箱', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('http://localhost:3000/account');
  await page.locator('.account-email').waitFor();

  const result = await testPage(page, {
    selector: '.account-email', scenario: 'email', repair: false
  });
  expect(hasFailure(result), JSON.stringify(result.stressed)).toBe(false);
});
```

`testPage` 结束后还原测试文字并移除临时样式。也可以直接使用[浏览器测量引擎](src/engine.mjs)，不依赖 Playwright。

## 交给编程助手

```sh
npx skills add woxxxxxxxx/crashtext --skill crashtext
```

安装后可以这样说。

> 用 CrashText 检查结账按钮。分别测试 320、390、768 像素宽度下的德语、阿拉伯语和 200% 字号。先复现问题，再改组件样式，最后关闭试修重跑，告诉我还有哪些情况没解决。

[配套技能](skills/crashtext/SKILL.md)负责指导助手复现和验证。测量工具本身直接读取浏览器的排版结果，无需接入大模型。

## 12 个场景

| 场景 | 容易发现的问题 |
| --- | --- |
| `name`、`german`、`expand` | 长姓名被截断，德语按钮放不下，文案加长一倍后挤出布局 |
| `email`、`id`、`url` | 没有空格的字符串撑开容器，把旁边的操作挤到屏幕外 |
| `money`、`cjk`、`arabic`、`emoji` | 大额价格、东亚文字、双向文字和组合表情的排版差异 |
| `large`、`spacing` | 字号放大到 200% 或字距增大后，固定高度的容器藏住下一行 |

也支持自定义文字。工具对比文字与容器的实际边界，尝试换行或调整尺寸，再逐条去掉多余规则。只有至少消除一个问题、且没有在测量范围内引入新问题的建议，才会显示给你复制。工具不会靠缩小字号、隐藏文字或添加省略号消除提示。

部分遮挡、复杂变换、伪元素、嵌套网页和 Shadow DOM 可能漏检。阿拉伯语场景只改变受测文字和方向。多语言验收、无障碍验收和视觉检查仍需人工完成。[查看检测方法和限制](GUIDE.md#measurement)

## 隐私和贡献

只在你有权测试且可信的页面上使用。命令行会运行目标页面的脚本。扩展会临时修改页面内容，站点脚本可能感知这些变化。工具没有内置埋点。报告可能包含元素选择器，截图可能包含隐私信息，分享前请先检查。

遇到误报或漏报，可以[提交一个脱敏的最小例子](CONTRIBUTING.md)，附上浏览器、宽度和预期效果。

[MIT 许可证](LICENSE) · DM Sans 和 Space Grotesk 字体分别遵循 [SIL Open Font License](web/fonts)。
