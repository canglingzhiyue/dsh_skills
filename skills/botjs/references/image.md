# 图像处理与 OpenCV

> Bot.js Pro 9 第二代 API（脚本首行 `"nodejs";`）的图像部分：`image`（读写与编解码、找色、找图、模板匹配、特征匹配）、`color`（`Color` / `HSLColor` / `HSVColor`）、`@autojs/opencv`（内置 OpenCV）。导入：`const image = require("image")`、`const { Color } = require("color")`、`const cv = require("@autojs/opencv")`。
> 约定：异步版返回 `Promise<T>`，同步版为同名加 `Sync`（参数相同、直接返回 `T`），下文成对书写。截图不在本模块：`requestScreenCapture()` / `capturer.nextImage()` 来自 `media_projection`（该模块页在文档中为空，用法见文末示例）。

## image 模块

### 类型别名与常量

```ts
type ImageFormat = "jpg" | "jpeg" | "png" | "webp";
type Region = Rect | number[];
const MAX_LEVEL_AUTO: -1;
```

- `ImageFormat`：压缩格式，用于 `encodeImage*` / `encodeImageToBuffer*`；`writeImage` 的格式由文件后缀决定。
- `Region`：区域，`Rect` 或 `number[]`（推断：数组元素为 `x, y, width, height`，文档未展开）。
- `MAX_LEVEL_AUTO`：常量 `-1`，名称表示"图像金字塔层级自动选取"，页面无说明。

### readImage / readImageSync · loadImage

```ts
function readImage(file: string): Promise<Image>
function readImageSync(file: string): Image
function loadImage(url: string): Promise<Image>   // 无 Sync 变体
```

`readImage` 读取本地文件并解析为 `Image`（支持相对路径；文件不存在或解析失败抛异常）。`loadImage` 加载 http/https 图片（地址不可访问或解析失败抛异常），只有异步版，必须 `await`。

- 参数：`file` (string) 文件路径；`url` (string) 以 `https` 或 `http` 开头的图片地址。
- 返回 `Promise<Image>`；`readImageSync` 同步返回 `Image`。

### decodeImage / decodeImageSync · decodeImageFromBuffer / decodeImageFromBufferSync

```ts
function decodeImage(str: string, encoding?: BufferEncoding): Promise<Image>   // encoding 默认 'base64'
function decodeImageSync(str: string, encoding?: BufferEncoding): Image
function decodeImageFromBuffer(buffer: Buffer): Promise<Image>
function decodeImageFromBufferSync(buffer: Buffer): Image
```

从字符串（默认 base64）或 `Buffer` 解码出图片，无法解码时抛异常；适合处理网络响应与 `fs.readFile` 结果。

- 参数：`str` (string) 字符串内容；`encoding` (BufferEncoding, 可选) 编码格式，默认 `'base64'`；`buffer` (Buffer) 图片二进制。
- 返回 `Promise<Image>`；两个 `*Sync` 版同步返回 `Image`。

### writeImage / writeImageSync

```ts
function writeImage(img: Image, file: string, quality?: number): Promise<void>
function writeImageSync(img: Image, file: string, quality?: number): void
```

把图片写入文件；**格式由文件后缀决定**，仅支持 `.jpg`、`.jpeg`、`.png`、`.webp`。

- `img` (Image): 要写入的图片。
- `file` (string): 路径，支持相对路径，必须以受支持的后缀结尾。
- `quality` (number, 可选): 质量 0-100，默认 100。
- 返回 `Promise<void>`；`writeImageSync` 同步返回 `void`。

### encodeImage / encodeImageSync · encodeImageToBuffer / encodeImageToBufferSync

```ts
function encodeImage(img: Image, encoding?: BufferEncoding, format?: ImageFormat, quality?: number): Promise<string>
function encodeImageSync(img: Image, encoding?: BufferEncoding, format?: ImageFormat, quality?: number): string
function encodeImageToBuffer(img: Image, format?: ImageFormat, quality?: number): Promise<Buffer>
function encodeImageToBufferSync(img: Image, format?: ImageFormat, quality?: number): Buffer
```

编码为字符串（默认 base64）或二进制 `Buffer`。注意 `encodeImageToBuffer` **没有 encoding 参数**。

- 参数：`encoding` (BufferEncoding, 可选) 默认 `'base64'`；`format` (ImageFormat, 可选) 默认 `'png'`；`quality` (number, 可选) 0-100，默认 100。
- 返回 `Promise<string>` / `Promise<Buffer>`；`*Sync` 版同步返回 `string` / `Buffer`。

### findColor / findColorSync · findMultiColors / findMultiColorsSync

```ts
function findColor(src: Image, color: Color, options: FindColorOptions): Promise<Point2 | null>
function findColorSync(src: Image, color: Color, options: FindColorOptions): Point2 | null
function findMultiColors(src: Image, colors: ColorPath, options?: FindColorOptions): Promise<Point2 | null>
function findMultiColorsSync(src: Image, colors: ColorPath, options?: FindColorOptions): Point2 | null
```

`findColor` 查找与 `color` 匹配的像素并返回位置，`options` **必填**（没有 `?`）；`findMultiColors` 按相对偏移匹配一组颜色、返回**基点**位置，`options` 可选。两者未命中均返回 `null`。

- 参数：`src` (Image) 待搜索图像；`color` (Color) 单色 / `colors` (ColorPath) 颜色 + 偏移序列；`options` (FindColorOptions, 除 findColor 外可选) 阈值与区域。
- 返回 `Promise<Point2 | null>`；`*Sync` 版同步返回 `Point2 | null`。

### detectsColor / detectsMultiColors

```ts
function detectsColor(src: Image, color: Color, x: number, y: number, options?: CompareColorOptions): boolean
function detectsMultiColors(src: Image, colors: ColorPath, x: number, y: number, options?: CompareColorOptions): boolean
```

判断指定坐标处的颜色（或一组带偏移的颜色）是否匹配。**同步返回 `boolean`，无 Sync 变体**（页面无说明，语义按参数推断：以 `(x, y)` 为基准点叠加偏移）。

- 参数：`x`、`y` (number) 判定基准坐标；`options` (CompareColorOptions, 可选) 颜色比较选项。
- 返回 `boolean`。

### findImage / findImageSync · findImageInRegion / findImageInRegionSync

```ts
function findImage(src: Image, template: Image, options?: FindImageOptions): Promise<Point2 | null>
function findImageSync(src: Image, template: Image, options?: FindImageOptions): Point2 | null
function findImageInRegion(src: Image, template: Image, x: number, y: number, width?: number, height?: number, threshold?: number): Promise<Point2 | null>
function findImageInRegionSync(src: Image, template: Image, x: number, y: number, width?: number, height?: number, threshold?: number): Point2 | null
```

在大图中搜索小图，返回模板匹配位置；`options` 可指定匹配精度、搜索区域和图像金字塔级别。`findImageInRegion` 是限定矩形区域的简写形态（区域与阈值直接作参数）。

- 参数：`src` (Image) 大图；`template` (Image) 小图/模板；`options` (FindImageOptions, 可选) 找图选项；或 `x`、`y` (number) 区域左上角、`width`/`height` (number, 可选) 区域宽高、`threshold` (number, 可选) 匹配阈值。
- 返回 `Promise<Point2 | null>`，未匹配为 `null`；`*Sync` 版同步返回 `Point2 | null`。

### matchTemplate / matchTemplateSync · matchFeatures

```ts
function matchTemplate(src: Image, template: Image, options: MatchTemplateOptions): Promise<Match[]>
function matchTemplateSync(src: Image, template: Image, options: MatchTemplateOptions): Match[]
function matchFeatures(scene: ImageFeatures, object: ImageFeatures, options?: FeatureMatchingOptions): Promise<ObjectFrame | null>
```

`matchTemplate` 模板匹配，返回**所有**匹配结果（数组，非单个坐标），适合多目标或需按相似度筛选的场景，`options` 必填。`matchFeatures` 特征点匹配：输入两张图各自由 `Image.detectAndComputeFeatures()` 得到的特征，求目标在场景中的位置框，适合缩放/旋转/透视下的找图，**无 Sync 变体**。

- 参数：`src` (Image) 大图；`template` (Image) 模板图；`options` (MatchTemplateOptions) 匹配选项（字段未知）；或 `scene`/`object` (ImageFeatures) 场景/目标特征、`options` (FeatureMatchingOptions, 可选) 匹配选项（字段未知）。
- 返回 `Promise<Match[]>` / `Promise<ObjectFrame | null>`；`matchTemplateSync` 同步返回 `Match[]`，`matchFeatures` 未匹配为 `null`。

## Image 类

> 代表图像对象，底层为 OpenCV `Mat`；由 `readImage`、`loadImage`、`decodeImage*`、`capturer.nextImage()` 或 `new Image(mat)` 得到。

### 构造、属性与 pixel

```ts
new Image(mat: Mat)

get mat(): Mat
get c4mat(): Mat        // 四通道 BGRA
get width(): number
get height(): number

pixel(x: number, y: number): Color
```

- `mat` (Mat): 底层 `Mat`，可直接对接 `@autojs/opencv` 的函数；`c4mat` (Mat): 四通道（BGRA）`Mat`，需要 alpha 或做 RGBA 运算时用；`width`/`height` (number): 宽高（像素）。
- `pixel`：取 `(x, y)` 处颜色，三通道按 **BGR**、四通道按 **BGRA**、单通道按灰度解释，同步返回 `Color`。
- 内部字段勿依赖：`_mat`、`_c4mat?`、`_onRecycledCallbacks`、私有 `convertToTargetColor`、私有静态 `of_ARGB_8888_Bitmap`。

### clip / clipSync

```ts
clip(rect: cv.Rect): Promise<Image>
clipSync(rect: cv.Rect): Image
```

用给定区域剪切图像，返回**新图像**（原图不变）。

- `rect` (cv.Rect): 剪切区域，如 `new cv.Rect(0, 0, 100, 100)`。
- 返回 `Promise<Image>`；`clipSync` 同步返回 `Image`。

### resize / resizeSync

```ts
resize(width: number, height: number, interpolation?: number): Promise<Image>
resizeSync(width: number, height: number, interpolation?: number): Image
```

缩放图像，返回新图像。

- `width`、`height` (number): 缩放后的宽高。
- `interpolation` (number, 可选): 插值方式，默认 `cv.INTER_LINEAR`；可用 `cv.INTER_AREA`、`cv.INTER_CUBIC`、`cv.INTER_LANCZOS4`、`cv.INTER_NEAREST` 等。
- 返回 `Promise<Image>`；同步版返回 `Image`。

### toBitmap · recycle · detectAndComputeFeatures · ofBitmap

```ts
toBitmap(): android.graphics.Bitmap
recycle(): void
detectAndComputeFeatures(options?: DetectAndComputeFeaturesOptions): Promise<ImageFeatures>
ofBitmap(bitmap: android.graphics.Bitmap): Image
```

- `toBitmap`：转为 Android `Bitmap`（交给 UI/Java API），同步返回 `android.graphics.Bitmap`。
- `recycle`：回收图像对象与底层 `Mat`，**回收后不得再对本对象做任何操作**；返回 `void`。
- `detectAndComputeFeatures`：做特征点检测并计算描述子，结果供 `matchFeatures` 使用，**无 Sync 变体**；返回 `Promise<ImageFeatures>`。（原文说明误抄自 `recycle`，语义按方法名与返回类型判断 —— 推断。）
- `ofBitmap`：Android `Bitmap` → `Image`，`bitmap` 为空或非 Bitmap 对象时抛异常；返回 `Image`。（文档未标 `Static`，语义为工厂方法 —— 推断。）

## 图像相关接口与类型

> 这批页面在官方文档中几乎全部为空（生成时无内容），字段名未出现；标注"推断"者仅由调用签名与命名反推，使用前先 `console.log` 实机确认。

### FindImageOptions

```ts
interface FindImageOptions
```

`findImage` / `findImageSync` 的选项。推断字段（依据 findImage 说明"匹配精度、搜索区域、图像金字塔级别"及常量 `MAX_LEVEL_AUTO`）：

- `threshold` (number, 可选, 推断): 匹配相似度阈值，越大越严格。
- 搜索区域 (Region 或 `x/y/width/height`, 可选, 推断): 限定搜索范围。
- `maxLevel` (number, 可选, 推断): 图像金字塔最大层级，`MAX_LEVEL_AUTO`（-1）为自动。

### FindColorOptions · MatchTemplateOptions · DetectAndComputeFeaturesOptions · FeatureMatchingOptions

```ts
interface FindColorOptions             // findColor（必填）/ findMultiColors（可选）
interface MatchTemplateOptions         // matchTemplate（必填）
interface DetectAndComputeFeaturesOptions   // Image.detectAndComputeFeatures
interface FeatureMatchingOptions            // matchFeatures
```

四页均为空、字段未知。推断：`FindColorOptions` 含 `threshold`（颜色误差，语义同 `CompareColorOptions.threshold`）与 `region`（限定区域）；`MatchTemplateOptions` 为阈值/匹配方法/区域一类；后两者分别对应枚举 `FeatureDetectMethod`（SIFT/ORB）与 `FeatureMatcher`（FLANN/暴力匹配）的选择项。

### ColorPath · OffsetColor

```ts
interface OffsetColor
type ColorPath = OffsetColor[]
```

多点找色的颜色路径：一组"颜色 + 相对偏移"。两页为空，元素结构未给出（推断：同旧版 Auto.js，形如 `[[0, 0, "#ff0000"], [10, 20, "#00ff00"]]`，即 `[dx, dy, 颜色字符串]`）。

### ImageFeatures · ImageFeaturesImpl · Match · ObjectFrame · FeatureMatchingResult

```ts
class ImageFeatures          // 特征点 + 描述子集合（推断）
class ImageFeaturesImpl      // ImageFeatures 的实现类
interface Match              // matchTemplate 返回数组元素（推断：位置 + 相似度）
interface ObjectFrame        // matchFeatures 的返回，目标位置框（推断）
interface FeatureMatchingResult   // 导出中无消费方
```

五个页面均为空，字段未知。`ImageFeatures` 只在 `detectAndComputeFeatures` → `matchFeatures` 之间流转，不要手工构造。

### Point2 · Rect

```ts
class Point2    // findColor / findImage / findMultiColors 的返回值，推断为 {x, y}
class Rect      // new cv.Rect(x, y, width, height)（推断：左上角 + 宽高）
```

两页均为空；`Rect` 的参数顺序由 `clip` 示例 `new cv.Rect(0, 0, 100, 100)` 反推，也是 `Region` 的成员类型。

## color 模块

### toColorInt

```ts
function toColorInt(number: number): number
```

把整数转为颜色整数：实际是把超过 int32 上限的数转成负数，例如 `0xFFFFFFFF` → `-1`。同步函数。

- `number` (number): 待转换的整数。
- 返回 `number`（可能为负）。

### new Color 与属性

```ts
new Color(value: number)   // 0xAARRGGBB

get alpha(): number     // 0-255，0 全透明、255 不透明
get red(): number       // 0-255
get green(): number     // 0-255
get blue(): number      // 0-255
get opacity(): number   // 0.0-1.0
get value(): number     // 32 位值：24-31 位 alpha、16-23 位 red、8-15 位 green、0-7 位 blue
```

只读、同步取值。

### 比较、字符串与 with* 复制

```ts
equals(obj: Color): boolean
isSimilarTo(other: Color, options?: CompareColorOptions): boolean
toString(): string

withAlpha(a: number): Color      // 通道范围 0-255
withBlue(b: number): Color
withGreen(g: number): Color
withRed(r: number): Color
withOpacity(opacity: number): Color   // 0.0-1.0
```

`equals` 判完全相等；`isSimilarTo` 按通道误差判相似（默认 `threshold` 16）；`toString` 的示例输出在原文中不一致（`0x77000000` 与 `Color(0xFFFF0000)`），**不要依赖固定格式**解析。`with*` 返回**新颜色**（原对象不变），只改对应通道；超出范围"会有意外问题"。

### Color 静态工厂

```ts
static fromARGB(a: number, r: number, g: number, b: number): Color        // a: 0-255
static fromRGB(r: number, g: number, b: number): Color                    // alpha 固定 255
static fromRGBO(r: number, g: number, b: number, opacity: number): Color  // opacity: 0-1
static fromGray(gray: number): Color                                      // R=G=B=gray, a=255
static parse(color: string): Color | null                                 // "#RRGGBB" 或 "#AARRGGBB"
```

`fromARGB` 越界值取 255 的模（原文如此）；`fromRGBO` 用浮点透明度。`parse` 解析失败返回 `null`（**不抛异常，务必判空**）。

### CompareColorOptions

```ts
interface CompareColorOptions {
  readonly ignoreAlphaChannel?: boolean;  // 默认 true
  readonly threshold?: number;            // 默认 16
}
```

- `ignoreAlphaChannel` (boolean, 可选): 是否忽略 alpha 通道，默认 `true`。
- `threshold` (number, 可选): 允许误差，默认 16；逐通道比较，各通道差值都小于该值才判相等。

## HSLColor 与 HSVColor

> 两者结构对应：只读分量 + `with*` 复制 + `toColor()` 转回 RGB + 静态工厂与插值。分量范围均为 `alpha` 0.0-1.0、`hue` 0.0-360.0、`saturation` 0.0-1.0。

### HSLColor

```ts
class HSLColor {
  readonly alpha: number;       // 0.0-1.0
  readonly hue: number;         // 0.0-360.0
  readonly lightness: number;   // 0.0-1.0，0 黑、1 白
  readonly saturation: number;  // 0.0-1.0

  toColor(): Color;
  toString(): String;
  equals(other: any): boolean;
  _scaleAlpha(factor: number): HSLColor;   // 内部用，勿依赖

  withAlpha(alpha: number): HSLColor;
  withHue(hue: number): HSLColor;
  withLightness(lightness: number): HSLColor;
  withSaturation(saturation: number): HSLColor;

  static fromAHSL(alpha: number, hue: number, saturation: number, lightness: number): HSLColor;
  static fromColor(color: Color): HSLColor;
  static lerp(a: HSLColor | null, b: HSLColor | null, t: number): HSLColor | null;
}
```

HSL 是"光"的感知模型（0.5 亮度处最饱和），适合调明暗与插值；`fromColor` 因浮点精度不保证与 `toColor()` 往返一致；`lerp` 的 `t` 允许越界外插、各通道越界值被裁剪，任一色为 null 时从另一色的透明版本插值。原文把 `a`、`b` 的类型标成了 `null`（笔误，应为 `HSLColor | null`）。

### HSVColor

```ts
class HSVColor {
  readonly alpha: number;       // 0.0-1.0
  readonly hue: number;         // 0.0-360.0
  readonly saturation: number;  // 0.0-1.0
  readonly value: number;       // 0.0-1.0，0 黑、1 全强度

  toColor(): Color;
  toString(): string;
  equals(other: any): boolean;
  _scaleAlpha(factor: number): HSVColor;

  withAlpha(alpha: number): HSVColor;
  withHue(hue: number): HSVColor;
  withSaturation(saturation: number): HSVColor;
  withValue(value: number): HSVColor;

  static fromAHSV(alpha: number, hue: number, saturation: number, value: number): HSVColor;
  static fromColor(color: Color): HSVColor;
  static lerp(a: HSVColor | null, b: HSVColor | null, t: number): HSVColor | undefined;
}
```

HSV 是"颜料"的感知模型（色相=颜料种类，饱和度=颜料量，明度=掺黑白量）。注意 `lerp` 返回类型原文写作 `undefined | HSVColor`（与 HSL 的 `null | HSVColor` 不一致，按原样保留）。

## opencv 模块（@autojs/opencv）

```js
const cv = require("@autojs/opencv");   // 内置模块，无需 npm i
```

- 由 opencv4nodejs 迁移而来；OpenCV 本身未翻译，其余 API 以 opencv4nodejs 与 OpenCV 4.5.1 官方文档为准，最常用的类是 `Mat`、`Rect`、`Point`。
- 已确认用法：`new cv.Mat(rows, cols, cv.CV_8UC3)`、`new cv.Mat(rows, cols, cv.CV_8UC1, 255)`、`new cv.Mat(rows, cols, cv.CV_8UC3, [255, 0, 0])`（`rows`=高、`cols`=宽，第 4 参为填充值）。
- 与 `image` 模块衔接：`Image.mat` / `Image.c4mat` 取底层 `Mat`；`Image.clip` 收 `cv.Rect`；`Image.resize` 的插值常量用 `cv.INTER_LINEAR`（默认）、`cv.INTER_AREA`、`cv.INTER_CUBIC`、`cv.INTER_LANCZOS4`、`cv.INTER_NEAREST`。
- `cv.Point2` / `cv.Rect` 的文档页为空，字段与构造参数未在官方文档给出。

## 枚举

### FeatureDetectMethod

| 枚举项 | 值 | 说明 |
| --- | --- | --- |
| `SIFT` | 1 | SIFT 特征检测：尺度不变、慢而稳 |
| `ORB` | 2 | ORB 特征检测：快，适合实时 |

### FeatureMatcher

| 枚举项 | 值 | 说明 |
| --- | --- | --- |
| `FLANNBASED` | 1 | FLANN 近似最近邻（配浮点描述子） |
| `BRUTEFORCE` | 2 | 暴力匹配 L2 |
| `BRUTEFORCE_L1` | 3 | 暴力匹配 L1 |
| `BRUTEFORCE_HAMMING` | 4 | 汉明距离（配 ORB 等二进制描述子） |
| `BRUTEFORCE_HAMMINGLUT` | 5 | 汉明距离，查表实现 |
| `BRUTEFORCE_SL2` | 6 | 对称 L2 |

> 两个枚举页只有枚举项、无说明；括号内为算法常识注解（推断）。选型以描述子类型为准：SIFT→浮点→`FLANNBASED`/`BRUTEFORCE`，ORB→二进制→`BRUTEFORCE_HAMMING`。

## 示例（除第二例的串联方式外均取自官方文档原文）

### 截图 + 找图

```js
"nodejs";

const { requestScreenCapture } = require('media_projection')
const { findImage, readImage } = require('image');

async function main() {
  const capturer = await requestScreenCapture();
  const template = await readImage("./template.png");
  const img = await capturer.nextImage();
  console.log(await findImage(img, template));
}
main();
```

### 读图 → 裁剪 → 写图（各 API 来自原文，串联方式为推断）

```js
"nodejs";
const cv = require("@autojs/opencv");
const { loadImage, writeImage } = require("image");

async function main() {
  const img = await loadImage("https://picsum.photos/200/300");
  const cut = img.clipSync(new cv.Rect(0, 0, 100, 100));  // 左上 100x100
  await writeImage(cut, "./output-100x100.png");          // 后缀决定格式
}
main();
```

## 已知缺陷与注意事项

- 空页面：`Point2`、`Rect`、`ImageFeatures`、`ImageFeaturesImpl` 及 `ColorPath`、`OffsetColor`、`DetectAndComputeFeaturesOptions`、`FeatureMatchingOptions`、`FeatureMatchingResult`、`FindColorOptions`、`FindImageOptions`、`Match`、`MatchTemplateOptions`、`ObjectFrame` —— 相关字段只能标"推断"。
- 本批素材中没有 `captureScreen`，也没有 `media_projection` 的 API 页面（该页为空）；截图能力只能由示例确认：`requestScreenCapture()` → `capturer.nextImage()` 得到 `Image`。
- `Image.detectAndComputeFeatures` 的说明文字误抄自 `recycle`；`Color.fromRGB` 的示例误写成 `Color.fromRGBO(255, 0, 0)`（少一个参数）。
- `Image.ofBitmap` 是 Bitmap→Image 的工厂，但签名未标 `Static`；`HSLColor.lerp` / `HSVColor.lerp` 的 `a`、`b` 类型被标成 `null`。
- 模块简介提到"灰度化"，但导出函数中没有灰度函数，`Image` 类也没有 `grayscale` / `scale` / `rotate` / `copy` 方法；灰度与旋转请走 `@autojs/opencv`（如 `cvtColor`、`rotate`）——推断。
- options 可选性不统一：`findColor`、`matchTemplate` 的 options 必填；`findImage`、`findMultiColors` 的 options 可选。
- `Image` 用完调 `recycle()` 释放 `Mat`（循环截图/找图尤其要注意），回收后不得再访问。
