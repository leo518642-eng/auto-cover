# 自动封面

**V2.1** · 根据照片匹配构图、字体和颜色，先出一张主图。确认后，沿用同一份人物素材和文案，排出方版与横版，交付高清 PNG 和可编辑的分层 PSD。

[下载安装包](./自动封面.zip?raw=true) · [查看 47 张参考的索引](./cover-series/references/library.md) · [查看 Skill 规则](./cover-series/SKILL.md)

## 同一张照片，三个比例

<table>
<tr>
<td width="29%"><img src="cover-series/references/cobalt.jpg" alt="钴蓝竖版，人物发顶压住主标题"></td>
<td width="32%"><img src="cover-series/references/square.jpg" alt="复古方版，左侧安排撕纸副题"></td>
<td width="39%"><img src="cover-series/references/wide.jpg" alt="复古横版，文字靠左、人像靠右"></td>
</tr>
<tr><td>竖版 3:4<br>1080 × 1440</td><td>方版 1:1<br>1440 × 1440</td><td>横版 4:3<br>1920 × 1440</td></tr>
</table>

## 安装和使用

1. 下载并解压「自动封面.zip」。在 Codex 中使用时，把整个 `cover-series` 文件夹放到个人目录 `~/.agents/skills/` 下。保留文件夹名，调用名为 `$cover-series`。
2. 打开新会话并上传照片。可以指定标题和风格，也可以让 Skill 看图选择。
3. 回复「就用这张」，即可继续生成其他尺寸。需要修改时，先改主图，确认后再批量输出。

> 用 $cover-series 给这张照片做一张生活 Vlog 封面。借用 D02 的构图，字写细一点，先给我看竖版。

> 就用这张。人物、标题和配色不变，补齐方版、横版和分层 PSD。

## 参考图册

解压后，在浏览器中打开 `cover-series/references/gallery.html`，可按编号、主题或字形搜索。图册包含 43 个外部参考案例和 4 张设计对照稿。参考图片的出处见[图册索引](./cover-series/references/library.md)，相关权利归原作者所有。制作新封面时使用自己的照片和文案。

## 本地导出

制作主图需要支持看图与图像处理的环境。批量导出脚本读取图层素材和版式参数，使用 Node.js 18+ 与 Python 3.9+。字体需自行准备。详见[素材与分层导出](./cover-series/references/export.md)、[多尺寸适配](./cover-series/references/resize.md)和[版式示例](./cover-series/assets/layout.example.json)。
