# 从确认图到系列成品

把 scripts 复制到本期工作目录，避免修改已安装的 Skill。需要 Node.js 18 或更高版本。已有依赖可直接使用，否则在脚本副本目录运行 `npm install --no-audit --no-fund`。打包使用 Python 3.9 或更新版本的标准库。脚本本地运行，不向外发送照片。

## 1. 准备主版

按 assets/layout.example.json 建 layout.json，替换示例的字体、素材、坐标和文案。示例采用 1080 × 1440 无字纸纹及同尺寸右侧透明人像，不自带字体和用户素材。纯照片可用整张原片，不能让同一人物在底图和透明层各出现一次。

- layers 从底到顶。用包含 layers 的对象分组。所有坐标相对于画布左上角，单位为像素。
- text 每行一个真实文字层。x 和 y 为基线起点，size 是字号，degrees 是顺时针角度，sx 与 sy 为字形缩放。maxWidth 限制一行总宽。fonts 中 file 是字体文件，ps 填字体内部的 PostScript 名称，可用 fc-scan 检查。选用有相应授权且覆盖全部字符的字库。
- image 适合纸张、撕边、颗粒等素材。smart 嵌入 PNG，可替换人像。图片使用 x、y、width、height 定位，宽高等比。需要套在文字上的纹理放到文字后面一层，设置 clip 为 true。每个被剪贴层支持一张纹理。
- polygon 通过 points 设置顶点，circle 通过 circle 设置圆心及半径。两者为独立形状层，color 为六位 RGB 色值。

在工作目录运行，第一次只交付这一张给用户。另存版本时一并更新 approvedPNG 为最终确认图的相对路径。

```sh
node scripts/compose.cjs layout.json proofs/v1
```

## 2. 收到明确确认后批量适配

默认主图 3x4、方图 1x1、横图 4x3。脚本沿画高等比缩放。每层 anchor 可取 0 左对齐、0.5 居中、1 右对齐。smart 默认靠右，其他元素默认靠左。人物在左时调整锚点。fit 设为 cover 时只适用于可裁切的无字背景，遇到关键场景需先扩背景并在 adapt 中指定新素材及对应坐标。

按照片调整各层 adapt 中对应比例的位置、尺寸。参看示例。主副标题、人物、主题色保持一致。横版与方版需要完全独立的排版时，可单独准备 layout 文件。只交两个尺寸的写法如下，路径相对于主版配置。

```json
"outputs": [
  {"id":"1x1","width":1440,"height":1440,"layout":"square/layout.json"},
  {"id":"4x3","width":1920,"height":1440,"layout":"wide/layout.json"}
]
```

使用独立布局时，保持文字层的顺序、内容、字体文件、PostScript 名和颜色以及智能对象素材一致。普通图片也可设 lockSource 为 true 锁定素材。适配脚本先检查这些内容，再读取成品 PSD 验证文字和智能对象。若填写 approvedPNG，会比对主版 PNG，默认主版 ID 为 3x4，其他情况用 approvedId 指定。用同一渲染环境生成预览和成品。只有用户已确认时才加 --confirmed，用户只要 PNG 时追加 --png-only。

```sh
node scripts/series.cjs layout.json delivery --confirmed
```

## 3. 检查并打包

把成品缩放至 240 像素宽，查看人脸、标题和边距。检查 PSD 的 type、smartobject 以及无字底图，逐层关闭核对。若出现遮挡，内部调整适配参数，在新目录重新导出。不要向用户重复询问尺寸。用同画布透明人像替换智能对象时最容易保留原构图。

把可再分发的字体和许可放在 delivery/fonts，说明放入 delivery/README.txt。打包脚本会核对 PNG 和 PSD 的实际尺寸，加入尺寸清单并校验 ZIP。使用干净的输出目录和新文件名。

```sh
python3 scripts/pack.py delivery covers.zip
```

如果只有一张外部扁平图，先按该图整理图层和实际字体，确认主版无明显差异后批量适配。无从还原的字体或遮挡部分要说明。若当前环境不支持 PSD，仍先交付已完成的图片，明确交代限制。
