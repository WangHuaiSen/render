# FirstLight III · 风车岛，极光之夜

[作品展示](作品展示.html)　·　[交互课堂](开始学习.html)　·　[24 秒短片](Night.mp4)　·　[52 秒技术拆解](Steps.mp4)　·　[五道 C++ 练习](lessons/练习.md)

完整解压后，双击「作品展示.html」。想动手就打开「开始学习.html」，用支持 WebGL 2 的桌面浏览器看画面。无需服务器。目录里的视频、源码和记录要一起保留。

这个项目沿用第一阶段的网格与相机、第二阶段的延迟光照与 SSAO。第三阶段的目标是回答三个问题。现在这帧需要执行哪些步骤？画面出错时，哪个环节最先出错？改了数据格式后，画质和速度各变了多少？

## 先复现一个问题

打开 [第 14 步](开始学习.html#14)，依次点「重现故障」「看底色」「看错误法线」「修好法线」「回到成片」。留意背光的屋顶和风车叶片。再从视图下拉框选「法线角误差」，来回点「错误解码」「正确解码」，比较同一位置的颜色。

1. 底色没有跟着变暗，先查影响光照的表面方向。
2. [写入端](shaders/Island.hlsl) 现在用 RG 存方向，B 存金属度，A 存粗糙度。旧读法会把 B 当成方向的第三个数。比如 B 等于 0，解码后 Z 就成了 −1。
3. [读取端](shaders/Surface.hlsli) 改为调用 [decodeOct](shaders/Oct.hlsli)，只用 RG 恢复方向。对照 [像素读回表](measurements/probe.csv)，后两行存的四个数相同，改变的是读法。固定像素 (1280, 665) 的角误差从 132.50° 降至 0.09°。这组数来自刻意触发的格式错配。
4. 再看 [调试层记录](measurements/debug.txt)。把同一张纹理的同一部分同时设为绘制目标和着色器输入，D3D11 会报警。但金属度和法线分量都是合法的浮点数，调试层猜不到含义。遇到这种错误，需要检查每一遍的结果和通道约定。

## 五步各学什么

| 入口 | 前面学过什么 | 现在动手验证 |
| --- | --- | --- |
| [13 渲染图](开始学习.html#13) | 第二阶段 08 的几何缓冲、12 的固定流程 | 从最终结果往回找输入，整帧 11 遍，单看法线 2 遍，查看滤后遮挡 4 遍 |
| [14 GPU 排错](开始学习.html#14) | 原课程第 24 章的法线、第二阶段 08 | 从底色和法线图找到首个差异，区分资源绑定错误与通道误读 |
| [15 法线压缩](开始学习.html#15) | 第二阶段 08、10 的表面属性与 PBR | 改八面体解码，观察背向表面的角误差 |
| [16 夜景泛光](开始学习.html#16) | 原课程第 25 章的 HDR、第二阶段 12 的合成 | 提取高亮，多次缩小后混合，再做色调映射。阈值过低会让墙面发灰 |
| [17 硬件实测](开始学习.html#17) | 第二阶段 12 的计时 | 用配对数据复算中位数和 P95，再看局部像素差异 |

课堂的「改代码」运行 WebGL 2 / GLSL，按 Ctrl + Enter 试改，编译失败时保留上次画面。收起编辑器会还原示例。网页修改只在当次练习中生效。[源码点读](开始学习.html#code) 对应原生的 C++ 与 HLSL。改完源文件后用下方命令重建课堂，讲解的高亮行会跟着代码定位。

## 一帧怎样组织

- [Renderer.cpp](src/Renderer.cpp) 说明每个绘制步骤要读什么、生成什么，并提供实际绘制代码。[RenderGraph.cpp](src/RenderGraph.cpp) 从选中的输出开始查找写入者，安排顺序，遇到重复写入、缺少输入、循环依赖或复用冲突就报错。
- [整帧记录](measurements/graph.json) 中，阴影与几何提供输入，SSAO 估算遮挡，滤波减少噪声，光照输出 HDR。泛光分出不同大小的光斑，最后合成。[法线记录](measurements/normal.json) 只需要几何和查看。
- 中间图 `quarter` 最后在第 7 遍被读取，`glow` 到第 9 遍才写入，序号从 0 开始。两者格式和尺寸相同，手动共用 `bloom[1]`，图编译时检查寿命有无重叠。若增加调试读取，就得重新检查这项条件。
- [Night.hlsli](shaders/Night.hlsli) 绘制极光和星空。[Bloom.hlsl](shaders/Bloom.hlsl) 让亮部向屏幕邻域扩散。泛光能改变窗灯周围的观感，物体受光仍由光照程序计算。

## 在 Windows 上运行

双击 `bin\FirstLightIII.exe` 可以直接看实时画面。需要支持 Direct3D 11 的 Windows x64 设备，保留 `shaders` 和 `assets`。下面的命令均从本目录运行。

```powershell
.\bin\FirstLightIII.exe --width 2560 --height 1440
```

| 键位 | 功能 |
| --- | --- |
| 空格、左右、上下 | 暂停动画、绕岛旋转、拉近或拉远 |
| M、N、H | 切换码头近景、昼夜、泛光 |
| P、X | 切换三张和两张颜色图、复现或修正通道误读 |
| 0–4 | 最终画面、底色、法线、深度、材质 |
| 5、6、7、8、9 | 原始遮挡、滤后遮挡、对照、全尺寸遮挡、泛光层 |

## 用 VS Code 写代码

打开 [工作区](FirstLight-III.code-workspace)。本地构建使用 Visual Studio 2022 的桌面 C++ 工具、Windows SDK 和 CMake 3.20 以上版本。VS Code 的 C/C++ 扩展用于 F5 调试，选择 13–17 的启动配置即可。测正式数据请用 Release。原生程序使用系统图形库。

```powershell
cmake -S . -B build -G "Visual Studio 17 2022" -A x64
cmake --build build --config Release --parallel
ctest --test-dir build -C Release --output-on-failure
.\build\Release\FirstLightIII.exe
```

在「终端 → 运行任务」选择「FirstLightIII · 运行单题」。在 [Practice.h](lessons/Practice.h) 补完函数后再跑同一题，第一次遇到 TODO 和失败是正常的。[练习说明](lessons/练习.md) 包含输入、预期结果和答案检查方式。练习与渲染器分开编译。

## 复现排错和计时

以下示例会写出记录，请为每轮使用新文件名。`--gpu` 指定本机 DXGI 枚举序号，其他电脑的顺序可能不同。只有一张显卡时先用 0。`--audit` 需要 Windows 的图形工具调试层。

```powershell
.\bin\FirstLightIII.exe --graph my-frame.json
.\bin\FirstLightIII.exe --graph my-normal.json --view 2
.\bin\FirstLightIII.exe --audit
.\bin\FirstLightIII.exe --gpu 1 --time 6 --day 0.43 --yaw 22 --pitch 7 --distance 18.5 --light 1.28 --strength 0.82 --width 2560 --height 1440 --probe 1280 665 --out my-pixel.csv
.\bin\FirstLightIII.exe --gpu 0 --bench --out my-first.csv
.\bin\FirstLightIII.exe --gpu 0 --bench --out my-repeat.csv
python tools/report.py my-first.csv my-repeat.csv
```

[实测看板](开始学习.html#perf) 可查原始计时、分项与图像差异。用 `python tools/report.py` 复算随包记录。保留同名的 `-quality.csv`。每轮预热 20 对、测量 100 对，顺序在 AB 和 BA 间交替。每对固定相机、时间、灯光、遮挡和泛光，只切换几何缓冲布局。整帧用 GPU 时间戳测量，不含窗口交换、图像回读和编码。某一遍的中位数不能直接与其他遍的中位数相加。

| 显卡 | 首轮整帧中位数，毫秒 | 复测，毫秒 |
| --- | --- | --- |
| Intel Graphics | 12.109 → 11.292，下降 6.74% | 11.613 → 11.025，下降 5.06% |
| RTX 5060 Laptop | 1.422 → 1.266，下降 11.00% | 1.423 → 1.265，下降 11.11% |

这里比较第三阶段同一程序的两种布局。三张颜色图用 RGBA8、RGBA16F、RGBA8，共 16 字节/像素。两张 RGBA8 共 8 字节/像素。2560 × 1440 时，单套颜色附件从 56.25 MiB 减少到 28.125 MiB，不含深度。为了交替测试，两套资源同时驻留。没有测量整机显存降幅或带宽计数器。

正常解码仍有量化误差。四个全景加一个码头近景，最终颜色平均绝对差约 0.20 / 255，局部单通道最大差为 65。打开「逐像素比较码头原图」，用同一坐标对照两张无损图片。该区只算一张码头近景，所以统计量与五个机位汇总不同。

## 重建网页或视频

使用 Python 3。网页构建只用标准库。重录需要 FFmpeg 支持 libx264 和字幕滤镜，支持中文的字体，以及对应的图形设备。视频逐帧从原生程序导出，均为无声 2560 × 1440。成片帧率由导出设置决定。

```powershell
python tools/build_page.py
python tools/capture.py --gpu 1 --out my-night.mp4
python tools/capture.py --gpu 1 --steps --out my-steps.mp4
```

默认调用 `bin\CaptureIII.exe`，改过 C++ 后可加 `--exe build\Release\CaptureIII.exe`。技术拆解的字幕保存在 [lesson.ass](tools/lesson.ass)，使用随包实测数据。如改用新测试结果，导出前同步更新字幕和展示页。
