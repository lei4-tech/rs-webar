# 围栏 AR 模型整改意见

**读者**：负责修改 fence3d 导出（`web_app_fence/app_framework/fence3d`）的 agent，以及 rs-webar 的维护者。

**依据**：
- 19 个样例：`rs-webar/public/models/samples/*.usdz`，由 `ExportFenceSample` 导出。
- 设备：Galaxy Tab S7 FE，Samsung Internet 31。
- 截图日期：2026-12-11。

**截图分两组**：
- **现状**：rs-webar 首页，用 three-live 渲染。
- **lab**：当时的对比页（已删除），原样加载同一个 USDZ，几何不动，换成 three.js 原生渲染器加 PBR 材质。lab 里的木纹是试验用的，产品已决定不用（见 A3）。

每个样式在 `img/<样式>.jpg` 有一张四宫格：左列是现状，右列是 lab；上排是全景，下排是近景。三类材料的总览拼图见 `img/now-*.jpg` 和 `img/lab-*.jpg`。

## 结论

"模型不真实"的原因有三层，各层负责的人不同：

| # | 问题 | 归属 | 影响 |
|---|---|---|---|
| A | 导出的几何丢掉了 App 里用来表现真实感的东西：板缝、倒角；网片单面；隐私条是整块板 | **fence3d 导出** | 所有平台，包括 iPhone Quick Look |
| B | 材质参数不对：金属、乙烯基、Woodgrain 乙烯基、刷漆木 | **fence3d 预设/导出** | 所有平台 |
| C | 网页端光照和渲染器太平：不随光照变化、没有真投影、默认俯视 | **rs-webar** | 网页 3D 和 Android AR |

C 已经在 rs-webar 里用 three.js 重写解决（见文末），**这份清单主要交给 fence3d 修 A 和 B**。iPhone 的 Quick Look 直接显示 USDZ 文件本身，网页端无论怎么改都改不了它的效果，所以 A、B 必须在导出时修好。

---

## A. 导出丢失的真实感（fence3d）

### A1. 对接的板之间零间隙，看不到板缝（最重要）

- **现象**：wood privacy、privacy-lattice、composite、vinyl privacy 整面看起来是一块板，见 `img/wood-privacy.jpg` 左列。
- **证据**：`wood-privacy.usdz` 里 `board_0` 的 x 坐标是 -1.75，`board_1` 是 3.75，板宽 5.5"，正好首尾相接。预设里 `wood-privacy.params.gap_in = 0`。
- **根因**：App 里能看到缝，是因为 `shaders/fence_board.mat` 在屏幕空间给每个零件画了一圈描边（`outlinePixels`、`outlineShade`）。USDZ 用的是 UsdPreviewSurface，没有这个着色器，描边在导出时就丢了。
- **整改**：
  1. 导出时，几何上给对接的板之间留出真实的缝：
     - 木板：每块收窄 3/16"（≈4.8 mm）。
     - 乙烯基企口板：每块收窄 1/16"–3/32"，或者做 V 形槽。
     - 只改导出的板宽，不改预设里的板距，这样 2D 的数量和间距都不受影响。
  2. lab 里用同样的做法验证过：每块板收窄 3/16"。效果见 `img/lab-wood-close.jpg`，板缝清楚，而且阳光会从缝里漏过来。

### A2. 狗耳顶、圆顶的板没有倒角

- **证据**：`impl/fence_part_placement.cc` 里，倒角只用在 `PartShape::kBox` 并且 `IsBoard` 的零件上（`BoardSection`）。狗耳顶、圆顶这类 `kTopped` 板走的是 `TopProfileOf` 的拉伸，不倒角。横档、立柱也不倒角。
- **结果**：木围栏里最常见的狗耳板（wood privacy、picket、shadowbox）边缘全是直角，没有高光边，几块板连在一起就分不清了。
- **整改**：
  - `kTopped` 板在拉伸厚度方向时，给两条长边加 `board_chamfer_in` 的倒角。
  - 立柱和横档加 1/8" 倒角，真实木材是 eased edge，四边都有圆角。
  - 倒角面用单独的法线，不要和正面共用顶点法线。

### A3. 木材：统一的漆面颜色，不加木纹（产品决定，2026-12-11）

- PM 提供的设计图里，木围栏外面都刷了漆，是统一的颜色。**不要加大面积的木纹贴图**，也不要做每块板的色差。
- 木材的真实感靠这几样：A1 的板缝、A2 的倒角、漆面的粗糙度（见 B 表），以及网页端的阴影和环境光。
- 之前 lab 里试过的木纹和每块板随机色差，不再采用。

### A5. 网片在 Quick Look 里只有一面可见（chain link、lattice、隐私条）

- **现象**：用户反馈 chain link 从一侧能看到铁丝网，从另一侧看是空的。
- **证据**：网片是一个零厚度的四边形，带 `doubleSided = 1`，见 `chainlink-residential.usda` 里的 `mesh_9`。
- **根因**：渲染端会不会尊重 `doubleSided` 不可靠。AR Quick Look（RealityKit）不同版本对它的处理不一致，不认的时候背面就被剔除。three-live 不做背面剔除，所以三星平板上两面都能看到（`img/chainlink-back.jpg`）。用户实测看到的单面，应该就是这种情况。
- **整改**：导出时，每个 `PartShape::kScreen` 网片再加一个背面副本，绕序反转、法线取反，沿法线方向偏移约 0.5 mm。不要依赖 `doubleSided`。

### A6. chain link privacy slats 是一整块板

- **证据**：`chainlink-privacy-slats` 的隐私条是一个 192 × 0.1 × 70" 的盒子，看起来是一整块深色平板（`img/now-metal-back.jpg` 第一张）。真实的隐私条是一根根约 1–1¼" 宽的竖条，穿在网眼里，条与条之间有细缝和交错。
- **整改**：至少给它一张竖条纹理，带细缝的 alpha 和每条之间的明暗差。更好的做法是直接生成竖条几何体。

---

## B. 材质参数（fence3d 预设或导出映射）

| 材料 | 现在 | 建议 | 说明 |
|---|---|---|---|
| ornamental（金属漆钢） | metallic 0.35，roughness 0.45 | **metallic 0.6–0.7，roughness 0.35–0.42**，加程序生成的"橘皮"法线贴图（金属漆的细微凹凸） | 产品要求金属要有金属度和一点反射。网页端现在有天空环境贴图，所以 metallic 高也不会再发灰 |
| chainlink 框架和铁丝（镀锌） | metallic 0.35，roughness 0.45 | metallic ≈0.9，roughness ≈0.45，颜色约 #9a9d9f | 包塑的另算：metallic 0，roughness 0.5 |
| vinyl | roughness 0.82 | roughness ≈0.4 | PVC 型材有一层柔光，0.82 看起来像石膏 |
| vinyl "Woodgrain" | 纯棕色 #9C7A55 | 保持纯色，roughness 同 vinyl | 和木材一样不加木纹 |
| composite | roughness 0.82 | roughness ≈0.6 | |
| wood（所有颜色，按刷漆处理） | roughness 0.82 | roughness ≈0.7，**统一颜色，不加木纹** | 见 A3 |

UsdPreviewSurface 都支持 `clearcoat` 和 `clearcoatRoughness`，Quick Look 会渲染。

---

## C. 网页端渲染（rs-webar，不交给 fence3d）

这部分我来处理，列在这里是为了说明为什么"不响应光照"不全是模型的问题：

**状态：已完成。** 首页已改用 three.js 重写（`src/viewer/`），three-live 已移除。下面是当时找到的原因：

1. **光照配比太平**：旧的 `src/model_glb.ts` 里的 `kLights` 是环境光 0.15、半球光 0.8、主光 0.7、补光 0.25。不分方向的光占了约 2/3，所以朝不同方向的面亮度几乎一样。在平板上把主光调强之后，板缝和体积感马上就出来了，见 `img/light-test.jpg`。
2. **three-live 1.5 渲染器本身的限制**：
   - 直射漫反射被固定乘了 0.75，光照在显示空间计算。
   - 没有阴影贴图，只有一块模糊的接触阴影，栅栏下面会出现虚线状的影子。
   - 没有环境遮蔽，默认也没有环境贴图。
   - 在 AR 里，光照估计只替换主光，半球光和环境光不变，所以 AR 里也几乎不随真实光线变化。
3. **默认视角是俯视**：three-live 的 phi 是从地面往上算的（90° 是正俯视），和 model-viewer 相反。现在默认 72°，所以一打开就是从高处往下看。
4. **现在的做法**（`src/viewer/stage.ts`、`environment.ts`，three.js r187）：
   - 用天空环境贴图（PMREM）做基于图像的光照，太阳光带 2048 的阴影贴图，色调映射用 Neutral。
   - 色彩管理按 sRGB/linear 正确处理。
   - AR 里用 `XREstimatedLight`，直接用 ARCore 估计的主光方向和环境反射，并且在真实地面上投影。
   - 截图对比见每个 `img/<样式>.jpg` 的右列（lab 版本）。

---

## 验收标准（fence3d 修完后）

1. 用新导出的 19 个样例替换 `public/models/samples/`，跑 `npm run dev`，用首页 `/?src=models/samples/<样式>.usdz` 逐个看。首页不再修改模型，看到的就是文件本身的效果。
2. 在 2.5 m 外平视 wood privacy，每块板都能分辨出来，板缝连续，没有断续。
3. iPhone 用 Quick Look 打开 chain link 和 lattice，**从正反两面**都能看到网格。
4. 铁艺有金属感：能看到天空的反射和漆面的细微凹凸；"White" 不发灰，"Black" 有柔和的高光。
5. 木材是均匀的漆面颜色，没有木纹；板与板之间靠板缝和倒角区分。
6. 换色（VariantSet）之后，法线贴图、板缝和倒角都还在。
