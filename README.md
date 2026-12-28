# 实时渲染与 AI 训练

[视频作品集](https://wanghuaisen.github.io/render/)　[交互式学习站](https://wanghuaisen.github.io/render/learn/)　[21 段作品与代码](https://wanghuaisen.github.io/render/learn/#works)

## AI 训练与渲染

每项实验都能查看实际训练记录、抽取的像素、模型输出和性能对比。点击「变差的点」可检查预测偏差。

| 任务 | 训练目标 | 源码 |
|---|---|---|
| [路径追踪降噪](https://wanghuaisen.github.io/render/learn/training/#denoise) | 用每像素 64 条光路的图像指导单样本降噪 | [train.py](https://wanghuaisen.github.io/render/learn/code/#denoise/train.py) |
| [环境光遮蔽修正](https://wanghuaisen.github.io/render/learn/training/#ao) | 用 64 次采样结果修正 4 次采样造成的暗部误差 | [train.py](https://wanghuaisen.github.io/render/learn/code/#ao/train.py) |
| [时序重建](https://wanghuaisen.github.io/render/learn/training/#motion) | 以原生 2K 为目标，学习上一帧颜色的权重和细节增益 | [study.py](https://wanghuaisen.github.io/render/learn/code/#motion/study.py) |

## 交互课程

[原课目录](https://wanghuaisen.github.io/render/learn/#course)　[球体求交](https://wanghuaisen.github.io/render/learn/1vscode-lite/阅读器.html#Chapter04/Sphere.cpp/16)　[风车岛的渲染架构](https://wanghuaisen.github.io/render/learn/1vscode-lite/项目架构.html#island)

原课和 Lucy 模型来自发财学长的 [FortuneRenderer](https://github.com/woyaofacai/FortuneRenderer/tree/b868def830aa166960a88d75d3ca69e0df15cfdf)。阅读器按需从该版本读取原课代码，使用教学版行号。上游文件暂时不可用时，可按页面提示重试。阅读进度保存在当前浏览器。页面可以在 Mac 学习，原生 Direct3D 11 示例需在 Windows 编译运行。训练曲线对应已完成的实验，浏览器用导出的权重进行推理。
## 实时渲染器与光照系统

- [风车岛](https://wanghuaisen.github.io/render/#film/wind/island)　Direct3D 11 实时渲染器，含[法线压缩](https://wanghuaisen.github.io/render/#film/wind/graph-notes)和[时序重建](https://wanghuaisen.github.io/render/#film/wind/motion)。
- [灯市与山门](https://wanghuaisen.github.io/render/#film/lights/lights)　WebGL 2 千灯绘制、[88 盏灯的溢出实验](https://wanghuaisen.github.io/render/#film/lights/overflow)和[山门的级联阴影](https://wanghuaisen.github.io/render/#film/gate/csm)。
- [星仪光环](https://wanghuaisen.github.io/render/#film/orbit/night)　距离场、金属反光和多级泛光。

## [海面反射、描边与环境光遮蔽](https://wanghuaisen.github.io/render/#studies)

[灯塔的海面反射](https://wanghuaisen.github.io/render/#film/tide/tide/compare) · [纸鹤的折痕](https://wanghuaisen.github.io/render/#film/crane/ink/compare) · [石廊的遮蔽](https://wanghuaisen.github.io/render/#film/hall/ssao/compare) · [回廊降噪](https://wanghuaisen.github.io/render/#film/denoise/ai/compare)

## [渲染短片与场景混剪](https://wanghuaisen.github.io/render/#shorts)

[光的轨迹](https://wanghuaisen.github.io/render/#film/journey/journey) 01:00 · [四景](https://wanghuaisen.github.io/render/#film/journey/seasons) 01:20 · [作品混剪](https://wanghuaisen.github.io/render/#film/reel/reel) 00:30

## 播放和测量

点击封面播放，点时间跳转镜头。“画面对比”可拖动分界线。视频以固定帧率导出，耗时来自各项目的独立测试。展开“实现与测试条件”查看硬件、分辨率与计时范围。《光的轨迹》片尾另用一个场景测量 BVH 的构建时间。
