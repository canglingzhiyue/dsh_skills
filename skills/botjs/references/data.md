# Bot.js Pro 9：datastore、zip 与插件

覆盖第二代（Node.js/V8）API 的 `datastore`（键值存储、编辑器、序列化器）、`zip`（压缩/解压/读写压缩包），以及 `plugin-7zip`、`plugin-ffmpeg`、`plugin-mlkit` 插件页。
脚本首行写 `"nodejs";`，模块用 CommonJS `require` 导入；操作以 Promise 为主，带 `Sync` 后缀的是同步版本。
素材：TypeDoc 页 `modules/datastore.md`、`interfaces/datastore.*`、`modules/zip.md`、`interfaces/zip.*`、`modules/plugin-*.md`。

```js
"nodejs";
const { createDatastore } = require("datastore");
const zip = require("zip");
const plugins = require("plugins");
```

## datastore — 本地键值存储

datastore 采用 key-value 形式存储，类似第一代 API 的 `storages`，并增加了异步读取、数据加密、自定义序列化。支持 `number`、`boolean`、`string`、`Array`、`Object`、`null`、`undefined` 等可转 JSON 的类型。
除非应用被卸载或主动删除，数据一直保留；**不同应用的数据隔离**（本体与打包应用不互通），同一应用的不同脚本共享——不加密时任何脚本知道名称即可读取。与一代 `storages` 不互通（即使名称相同）。敏感数据可指定 `encryptionKey`，但密钥在客户端可被逆向获取，只能提高门槛、不是安全存储。

```js
const { createDatastore } = require('datastore');
const datastore = createDatastore('example.test');   // 同名共享、异名隔离
async function main() {
    await datastore.set('hello', 'world');
    console.log(await datastore.get('hello'));        // 'world'
    console.log(await datastore.remove('hello'));     // 返回被移除的值
    await datastore.set('versions', { nodejs: process.version });
    await datastore.clear();
}
main().catch(console.error);
```
### createDatastore(name, options?) / DatastoreOptions

```ts
function createDatastore(name: string, options?: DatastoreOptions): Datastore;
interface DatastoreOptions {
    encryptionKey?: any;
    serializer?: Serializer;
}
```
创建本地存储：不同名称的数据隔开，相同名称的数据共享，**同步返回 `Datastore`，不是 Promise**。若存储已加密、而创建时未指定或指定错误密钥，**创建不会报错**，要到读取时才可能拿到错误数据或抛反序列化异常。

- `name` (string): 存储名称
- `options` (DatastoreOptions, 可选): 创建选项
- `encryptionKey` (any, 可选): 加密 Key，须为长度 16、32 或 64 的字符串或二进制数据（对应 AES128、AES256、AES512）
- `serializer` (Serializer, 可选): 自定义序列化器，默认 JSON 序列化

返回 `Datastore`。加密存储示例：`createDatastore('example.encrypted', { encryptionKey: 'bCGwOgwzsCqXQFaW' })`（16 位密钥）。
### Datastore（12 个方法：get / getSync / set / setSync / remove / removeSync / contains / containsSync / edit / editSync / clear / clearSync）

```ts
get<T>(key: string): Promise<undefined | T>;
getSync<T>(key: string): undefined | T;
set<T>(key: string, value: T): Promise<void>;
setSync<T>(key: string, value: T): void;
remove<T>(key: string): Promise<undefined | T>;
removeSync<T>(key: string): undefined | T;
contains(key: string): Promise<boolean>;
containsSync(key: string): boolean;
edit(block: (editor: DatastoreEditor) => void): Promise<void>;
editSync(block: (editor: DatastoreEditor) => void): void;
clear(): Promise<void>;
clearSync(): void;
```
标记 `Sync` 的方法大多不必用，尤其 UI 线程中应优先用异步版。

- `get`/`getSync`：读取 key 的数据，不存在返回 `undefined`；返回 `Promise<undefined | T>` / `undefined | T`
- `set`/`setSync`：保存键值对，**内部用 `JSON.stringify()` 转字符串再存**，value 必须可 JSON 化；返回 `Promise<void>` / `void`
- `remove`/`removeSync`：移除 key 并返回被移除的值，key 不存在时为 `undefined`；返回 `Promise<undefined | T>` / `undefined | T`
- `contains`/`containsSync`：判断是否包含某 key；返回 `Promise<boolean>` / `boolean`
- `edit`/`editSync`：批量编辑，`block` 中对编辑器多次 `set`/`remove`/`clear`，结束后一次性写回文件，比逐条写入高效；返回 `Promise<void>` / `void`
- `clear`/`clearSync`：删除当前本地存储及其全部数据；返回 `Promise<void>` / `void`
- `key` (string) 为键值；`value` (T) 为值；`block` 为 `(editor: DatastoreEditor) => void`

注意：`get` 的原文说明提到「指定默认值参数」，但签名中**没有该参数**，实际不支持默认值（文档遗留文字）。
### DatastoreEditor（set / remove / clear）

`edit(block)` 回调中的编辑器，方法均**返回自身**（可链式），改动在 `edit` 结束后批量写回。

```ts
set<T>(key: string, value: T): DatastoreEditor;
remove(key: string): DatastoreEditor;
clear(): DatastoreEditor;
```
- `set`：设置键值（`key` string、`value` T）
- `remove`：移除键值（`key` string）
- `clear`：清空本地存储

### Serializer（valueToString / valueFromString）

本地存储序列化器，可自定义（如存非 JSON 结构）。

```ts
interface Serializer {
    valueToString(value: any): string;
    valueFromString(data: string): any;
}
```
- `valueToString(value)`：把要保存的数据序列化成字符串；`value` (any) 为该序列化器支持的可序列化类型
- `valueFromString(data)`：把存储中的字符串反序列化回数据；`data` (string)

默认 JSON 序列化器（原文给出，可作自定义模板；此处为等价简写）：

```js
const jsonSerializer = {
  valueToString: d => (typeof d === 'undefined' ? '' : JSON.stringify(d)),
  valueFromString: d => ((d === null || d.length === 0) ? undefined : JSON.parse(d)),
};
```
### 文件位置与共享

文档**未给出存储文件的具体磁盘路径**，只给出可依赖的事实：数据在应用卸载或主动 `clear` 前一直保留；本体与打包应用、不同应用之间隔离；同应用不同脚本的同名存储共享。跨脚本共享配置直接约定名称即可；要防止他人直接读取时用 `encryptionKey`（客户端仍可被逆向）。

## zip — 压缩与解压

Zip 模块处理文件压缩与解压，支持加密压缩（底层为 zip4j）。
### ZipFileAttribute / open

```ts
type ZipFileAttribute = "all" | "archive" | "dateTime" | "hidden" | "system" | "readOnly";
function open(file: string): ZipFile;
```
`ZipFileAttribute` 是解压时可忽略的文件属性（供 `UnzipOptions.ignoreAttributes`）：`all` 所有属性、`archive` 压缩包属性、`dateTime` 时间、`hidden` 隐藏、`system` 系统文件、`readOnly` 只读。
`open` 打开 zip 文件（`file` string 为压缩包路径）并返回 `ZipFile`，用于增删文件、取文件头、解压等——**文档签名标为同步返回，但官方示例写作 `await zip.open('test.zip')`**（两处不一致，保留原样）。
### unzip(zipFile, dest, options?)

```ts
function unzip(zipFile: string, dest: string, options?: UnzipOptions): Promise<void>;
```
解压 zip 文件。`dest` 不存在则创建并把内容解压进去；`dest` 已存在则在 `dest` 下创建与 `zipFile` 同名的文件夹再解压。

- `zipFile` (string): 需解压的压缩包路径
- `dest` (string): 解压目标文件夹
- `options` (UnzipOptions, 可选): 解压选项

返回 `Promise<void>`。
### zipDir / zipFile / zipFiles

```ts
function zipDir(dir: string, dest: string, options?: ZipOptions): Promise<ZipFile>;
function zipFile(file: string, dest: string, options?: ZipOptions): Promise<ZipFile>;
function zipFiles(fileList: string[], dest: string, options?: ZipOptions): Promise<ZipFile>;
```
- `zipDir`：压缩文件夹下所有文件/文件夹（含子文件夹）到 `dest`；`dir` (string) 源文件夹
- `zipFile`：压缩单个文件到 `dest`；`file` (string) 源文件
- `zipFiles`：压缩多个文件到 `dest`，**`fileList` 中不能包含文件夹**；`fileList` (string[])
- 三者共有的 `dest` (string) 为压缩包路径、`options` (ZipOptions, 可选) 为压缩选项，均返回 `Promise<ZipFile>`

### ZipOptions

压缩选项，用于 `zipDir`/`zipFile`/`zipFiles` 与 `ZipFile` 的 `addFile`/`addFiles`/`addFolder`。

```ts
interface ZipOptions {
    aesKeyStrength?: "AES_STRENGTH_128" | "AES_STRENGTH_192" | "AES_STRENGTH_256";
    compressionLevel?: number;
    compressionMethod?: "COMP_STORE" | "COMP_DEFLATE";
    defaultFolderPath?: string;
    encryptionMethod?: "ENC_NO_ENCRYPTION" | "ENC_METHOD_STANDARD" | "ENC_METHOD_AES";
    fileNameInZip?: string;
    includeRootFolder?: boolean;
    password?: string;
    readHiddenFiles?: boolean;
    rootFolderInZip?: string;
}
```
- `aesKeyStrength` (可选): AES 强度，`AES_STRENGTH_128`/`192`/`256`；`compressionLevel` (可选): 0~9，0 不压缩、9 最好但慢，默认 5
- `compressionMethod` (可选): `COMP_STORE` 仅打包不压缩、`COMP_DEFLATE` 压缩（默认）
- `defaultFolderPath` (可选): 压缩/添加文件时在包内的默认文件夹位置
- `encryptionMethod` (可选): `ENC_NO_ENCRYPTION` 不加密（默认）、`ENC_METHOD_STANDARD` 标准加密、`ENC_METHOD_AES` AES 加密
- `fileNameInZip` (可选): 文件在压缩包内的路径/名称
- `includeRootFolder` (可选): 是否把父文件夹包进 zip，默认 true
- `password` (可选): 加密密码；**只设密码不设加密方法时默认 AES**
- `readHiddenFiles` (可选): 压缩文件夹时是否含隐藏文件，默认 true
- `rootFolderInZip` (可选): 压缩包首目录名，没有首目录时会创建

### UnzipOptions

解压选项（`unzip`、`ZipFile.extractFile`、`ZipFile.extractAll`）。

```ts
interface UnzipOptions {
    ignoreAttributes?: ZipFileAttribute[];
    password?: string;
}
```
- `ignoreAttributes` (ZipFileAttribute[], 可选): 写盘时要忽略的文件属性，默认空
- `password` (string, 可选): 解压加密文件的密码

用法：`unzip("test.zip", "./dest", { ignoreAttributes: ["hidden", "system"] })`（原文示例）。
### ZipFile

由 `open` 返回，用于在压缩包中增删文件、取文件头信息、解压。

```ts
addFile(file: string, options?: ZipOptions): Promise<void>;
addFiles(fileList: string[], options?: ZipOptions): Promise<void>;
addFolder(folder: string, options?: ZipOptions): Promise<void>;
extractAll(dest: string, options?: UnzipOptions): Promise<void>;
extractFile(file: string, dest: string, options?: UnzipOptions, newFileName?: string): Promise<void>;
getFileHeader(file: string): any;
getFileHeaders(): any[];
getPath(): string;
isEncrypted(): boolean;
isValidZipFile(): boolean;
removeFile(file: string): Promise<void>;
setPassword(password: string): void;
```
- `addFile` / `addFiles(fileList)` / `addFolder`：向包内添加单个文件 / 多个文件 / 整个文件夹，均返回 `Promise<void>`
- `extractAll(dest, options?)`：解压全部到 `dest`，返回 `Promise<void>`
- `extractFile(file, dest, options?, newFileName?)`：提取包内指定文件到 `dest`，`newFileName` 可改名；**目标路径无效会抛异常**
- `getFileHeader(file)` / `getFileHeaders()`：取包内指定文件 / 全部文件的文件头（校验值、是否加密、注释等），返回 zip4j `FileHeader` 对象或数组
- `getPath()`：当前压缩包路径；`isEncrypted()`：是否为加密压缩包
- `isValidZipFile()`：是否为有效压缩包；路径不是 zip 或文件不存在时返回 `false`
- `removeFile(file)`：删除包内指定文件；文件不存在抛异常，**分卷 zip 会抛异常**（zip 规范不允许更新拆分档案）
- `setPassword(password)`：加密压缩包必须先设正确密码才能解压；未设密码就解压会抛异常，目标文件不存在时调用会抛 `ZipException`

## plugin-7zip

素材页（`v9/generated/modules/plugin-7zip.md`）**正文为空**：官方文档未给出该插件的包名、安装包、加载方式与任何方法/导出，无法确认任何签名。只能按插件体系通用方式 `require('plugins').load('<包名>')` 加载，具体包名与能力需查插件商店说明（推断，未在文档中确认）。

## plugin-ffmpeg — FFMpeg 插件

官方 FFMpeg 插件，可调用 FFmpeg 处理音视频文件/流：格式转换（视频提取音频、提取图片、mp4 转 avi）、视频加水印等。**从 Pro 9.2 起打包时插件可合并进 apk，安装后无需再单独装插件。**

```js
"nodejs";
const plugins = require('plugins');
const ffmpeg = plugins.load('org.autojs.plugin.ffmpeg');   // 原文示例未 await
console.log(ffmpeg.inProcess.exec(`-i "/sdcard/input.mp4" "/sdcard/output.mp3"`));
```
- 插件页未给 TypeDoc 签名，只能确认示例形态：`plugins.load('org.autojs.plugin.ffmpeg')` 得到插件对象，`inProcess.exec(args)` 传入 ffmpeg 命令行参数并返回结果（推断：`args` 不含 `ffmpeg` 本身）
- 平台提供 32/64 位插件 APK 供安装；打包方式见打包文档

## plugin-mlkit — 官方 MLKitOCR 插件

官方 MLKitOCR 模块，基于谷歌 MLKit，识别速度超过绝大部分 OCR；下载后需安装才能用，打包时可合并进安装包（**需要 Pro 9.2.11 以上版本**）。

```js
"nodejs";
const plugins = require('plugins');
const { requestScreenCapture } = require('media_projection');
async function main() {
    const MLKitOCR = await plugins.load('org.autojs.autojspro.plugin.mlkit.ocr');
    const ocr = new MLKitOCR();
    const capturer = await requestScreenCapture();
    const capture = await capturer.nextImage();
    console.log(await ocr.detect(capture));   // 检测截图文字
}
main().catch(console.error);
```
- 插件页未给 TypeDoc 签名，只能确认示例形态：`await plugins.load('org.autojs.autojspro.plugin.mlkit.ocr')` 得到类，`new` 出 OCR 对象，`await ocr.detect(image)` 返回识别结果（推断：入参为截图对象）
- 首次检测耗时较长，耗时取决于图片大小、内容与文字数量
