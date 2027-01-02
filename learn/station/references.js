'use strict';
const referenceBook = {
 "101": [
  "GAMES101 · 现代计算机图形学入门",
  "https://games-cn.org/intro-graphics/",
  "课程"
 ],
 "103": [
  "GAMES103 · 基于物理的计算机动画",
  "https://games-cn.org/games103/",
  "课程"
 ],
 "104": [
  "GAMES104 · 现代游戏引擎导论（视频）",
  "https://www.bilibili.com/video/BV1oU4y1R7Km",
  "课程"
 ],
 "201": [
  "GAMES201 · 高级物理引擎实战",
  "https://games-cn.org/games201/",
  "课程"
 ],
 "202": [
  "GAMES202 · 高质量实时渲染",
  "https://games-cn.org/games202/",
  "课程"
 ],
 "adv": [
  "SIGGRAPH · 实时渲染进展讲义",
  "https://advances.realtimerendering.com/",
  "论文与演讲"
 ],
 "ai": [
  "PyTorch · 数据集与加载器",
  "https://docs.pytorch.org/tutorials/beginner/basics/data_tutorial.html?highlight=dataset",
  "文档"
 ],
 "alg": [
  "MIT 6.006 · 算法导论",
  "https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/",
  "课程"
 ],
 "anim": [
  "Epic · 动画曲线编辑器",
  "https://dev.epicgames.com/documentation/unreal-engine/animation-curve-editor-in-unreal-engine",
  "文档"
 ],
 "arch": [
  "NVIDIA GPU Gems · 图形管线性能",
  "https://developer.nvidia.com/gpugems/gpugems/part-v-performance-and-practicalities/chapter-28-graphics-pipeline-performance",
  "文档"
 ],
 "art": [
  "Blender Studio · 灯光类型",
  "https://studio.blender.org/training/blender-fundamentals-45-lts/blender_4-5_lts_light-types/",
  "课程"
 ],
 "asset": [
  "Epic · 自动生成 LOD",
  "https://dev.epicgames.com/documentation/en-us/unreal-engine/static-mesh-automatic-lod-generation-in-unreal-engine",
  "文档"
 ],
 "bpy": [
  "Blender Python · 快速入门",
  "https://docs.blender.org/api/current/info_quickstart.html",
  "文档"
 ],
 "brdf": [
  "PBRT 第四版 · 反射模型",
  "https://pbr-book.org/4ed/Reflection_Models",
  "书籍"
 ],
 "calc": [
  "3Blue1Brown · 微积分的本质",
  "https://www.3blue1brown.com/topics/calculus",
  "课程"
 ],
 "code": [
  "LearnOpenGL · 示例源码",
  "https://github.com/JoeyDeVries/LearnOpenGL",
  "源码"
 ],
 "color": [
  "Blender · 色彩管理",
  "https://docs.blender.org/manual/zh-hans/4.4/render/color_management.html",
  "文档"
 ],
 "compose": [
  "Blender · 相机与构图",
  "https://docs.blender.org/manual/en/5.4/render/cameras.html",
  "文档"
 ],
 "compute2": [
  "Microsoft · numthreads",
  "https://learn.microsoft.com/en-us/windows/win32/direct3dhlsl/sm5-attributes-numthreads",
  "文档"
 ],
 "cpp": [
  "C++ Core Guidelines",
  "https://isocpp.github.io/CppCoreGuidelines/CppCoreGuidelines",
  "文档"
 ],
 "cpp2": [
  "Microsoft · 对象生命周期与 RAII",
  "https://learn.microsoft.com/en-us/cpp/cpp/object-lifetime-and-resource-management-modern-cpp",
  "文档"
 ],
 "curve": [
  "PBRT 第四版 · 曲线",
  "https://www.pbr-book.org/4ed/Shapes/Curves",
  "书籍"
 ],
 "defer": [
  "LearnOpenGL · 延迟着色",
  "https://learnopengl.com/Advanced-Lighting/Deferred-Shading",
  "课程"
 ],
 "denoise": [
  "Intel Open Image Denoise · 使用指南",
  "https://www.openimagedenoise.org/documentation.html",
  "文档"
 ],
 "dx": [
  "Microsoft · DirectX 图形示例",
  "https://github.com/microsoft/DirectX-Graphics-Samples",
  "源码"
 ],
 "engine": [
  "Epic · 图形编程与渲染线程",
  "https://dev.epicgames.com/documentation/unreal-engine/graphics-programming-overview-for-unreal-engine?lang=en-US",
  "文档"
 ],
 "epic": [
  "Epic · 蓝图可视化脚本入门",
  "https://dev.epicgames.com/documentation/zh-cn/unreal-engine/introduction-to-blueprints-visual-scripting-in-unreal-engine",
  "文档"
 ],
 "fil": [
  "Google Filament · 实时物理材质",
  "https://google.github.io/filament/main/filament.html",
  "文档"
 ],
 "film": [
  "Disney · 基于物理的着色",
  "https://www.disneyanimation.com/publications/physically-based-shading-at-disney/",
  "论文与演讲"
 ],
 "fluid": [
  "Epic · Niagara 流体",
  "https://dev.epicgames.com/documentation/unreal-engine/niagara-fluids-in-unreal-engine",
  "文档"
 ],
 "fog": [
  "Epic · 体积雾",
  "https://dev.epicgames.com/documentation/en-us/unreal-engine/volumetric-fog-in-unreal-engine?lang=en-US",
  "文档"
 ],
 "frame": [
  "Unity 6 · 帧调试器",
  "https://docs.unity3d.com/6000.0/Documentation/Manual/FrameDebugger.html",
  "文档"
 ],
 "fund": [
  "Fundamentals of Computer Graphics · 第五版配套页",
  "https://www.cs.cornell.edu/~srm/fcg5/",
  "书籍"
 ],
 "gauss": [
  "INRIA · 3D Gaussian Splatting",
  "https://repo-sam.inria.fr/fungraph/3d-gaussian-splatting/",
  "论文与演讲"
 ],
 "gdc": [
  "GDC Vault · 免费演讲选集",
  "https://gdcvault.com/free",
  "论文与演讲"
 ],
 "geom": [
  "libigl · 几何处理教程",
  "https://libigl.github.io/tutorial/",
  "课程"
 ],
 "github": [
  "PBRT 第四版 · C++ 源码",
  "https://github.com/mmp/pbrt-v4",
  "源码"
 ],
 "gl": [
  "LearnOpenGL · 第一个三角形",
  "https://learnopengl.com/Getting-started/Hello-Triangle",
  "课程"
 ],
 "glass": [
  "LearnOpenGL · 环境映射与折射",
  "https://learnopengl.com/Advanced-OpenGL/Cubemaps",
  "课程"
 ],
 "glsl": [
  "Khronos · GLSL 着色阶段",
  "https://docs.vulkan.org/glsl/latest/chapters/overview.html",
  "文档"
 ],
 "gpuarch": [
  "NVIDIA · CUDA 编程模型",
  "https://docs.nvidia.com/cuda/cuda-programming-guide/01-introduction/programming-model.html",
  "文档"
 ],
 "graph": [
  "Unity · Shader Graph 17",
  "https://docs.unity3d.com/Packages/com.unity.shadergraph@17.0/manual/index.html",
  "文档"
 ],
 "gs": [
  "INRIA · 3DGS 参考实现",
  "https://github.com/graphdeco-inria/gaussian-splatting",
  "源码"
 ],
 "hair": [
  "Epic · 着色模型与头发",
  "https://dev.epicgames.com/documentation/unreal-engine/shading-models-in-unreal-engine?lang=en-US",
  "文档"
 ],
 "hdr": [
  "Unity · HDRP 17",
  "https://docs.unity3d.com/Packages/com.unity.render-pipelines.high-definition@17.0/manual/index.html",
  "文档"
 ],
 "hlsl": [
  "Microsoft · HLSL 参考",
  "https://learn.microsoft.com/en-us/windows/win32/direct3dhlsl/dx-graphics-hlsl",
  "文档"
 ],
 "hlsl2": [
  "Microsoft · Shader Model 5",
  "https://learn.microsoft.com/en-us/windows/win32/direct3dhlsl/d3d11-graphics-reference-sm5",
  "文档"
 ],
 "houd": [
  "SideFX · Houdini 手册",
  "https://www.sidefx.com/docs/houdini/",
  "文档"
 ],
 "ibl": [
  "LearnOpenGL · 镜面 IBL",
  "https://learnopengl.com/PBR/IBL/Specular-IBL",
  "课程"
 ],
 "interview": [
  "Microsoft Careers · 技术面试",
  "https://careers.microsoft.com/v2/global/en/hiring-tips/technical-interviewing",
  "职业"
 ],
 "jobs": [
  "Riot Games · 作品集建议",
  "https://www.riotgames.com/en/portfolio-and-reel-suggestions",
  "职业"
 ],
 "lumen": [
  "Epic · Lumen 技术细节",
  "https://dev.epicgames.com/documentation/zh-cn/unreal-engine/lumen-technical-details-in-unreal-engine",
  "文档"
 ],
 "math": [
  "3Blue1Brown · 线性代数的本质",
  "https://www.3blue1brown.com/topics/linear-algebra",
  "课程"
 ],
 "maya": [
  "Autodesk · Maya Python",
  "https://help.autodesk.com/view/MAYAUL/2027/ENU/?guid=GUID-55B63946-CDC9-42E5-9B6E-45EE45CFC7FC",
  "文档"
 ],
 "metal": [
  "Apple · Metal 示例代码",
  "https://developer.apple.com/metal/sample-code/",
  "源码"
 ],
 "mits": [
  "Mitsuba 3 · 渲染器手册",
  "https://mitsuba.readthedocs.io/en/stable/",
  "文档"
 ],
 "nanite": [
  "Epic · Nanite 虚拟几何体",
  "https://dev.epicgames.com/documentation/zh-cn/unreal-engine/nanite-virtualized-geometry-in-unreal-engine",
  "文档"
 ],
 "nerf": [
  "原作者项目页 · NeRF",
  "https://www.matthewtancik.com/nerf",
  "论文与演讲"
 ],
 "nerfcode": [
  "NeRF · 参考实现",
  "https://github.com/bmild/nerf",
  "源码"
 ],
 "niag": [
  "Epic · Niagara 系统概览",
  "https://dev.epicgames.com/documentation/unreal-engine/overview-of-niagara-effects-for-unreal-engine?lang=en-US",
  "文档"
 ],
 "nsight": [
  "NVIDIA · Nsight Graphics",
  "https://docs.nvidia.com/nsight-graphics/",
  "文档"
 ],
 "ocw": [
  "MIT 6.837 · 计算机图形学",
  "https://ocw.mit.edu/courses/6-837-computer-graphics-fall-2012/",
  "课程"
 ],
 "open": [
  "GAMES104 · Piccolo 引擎源码",
  "https://github.com/BoomingTech/Piccolo",
  "源码"
 ],
 "pack": [
  "Epic · 纹理遮罩与通道打包",
  "https://dev.epicgames.com/documentation/unreal-engine/using-texture-masks-in-unreal-engine",
  "文档"
 ],
 "paint": [
  "Adobe · Substance 3D Painter 烘焙",
  "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/baking/baking",
  "文档"
 ],
 "painter2": [
  "Adobe · 烘焙网格贴图",
  "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/baking/how-to-bake-mesh-maps",
  "文档"
 ],
 "path": [
  "Ray Tracing in One Weekend · 在线书",
  "https://raytracing.github.io/books/RayTracingInOneWeekend.html",
  "书籍"
 ],
 "pbr": [
  "LearnOpenGL · 物理材质理论",
  "https://learnopengl.com/PBR/Theory",
  "课程"
 ],
 "pbrt": [
  "PBRT 第四版 · 完整在线教材",
  "https://pbr-book.org/4ed/contents",
  "书籍"
 ],
 "perf": [
  "Epic · 性能分析入门",
  "https://dev.epicgames.com/documentation/unreal-engine/introduction-to-performance-profiling-and-configuration-in-unreal-engine",
  "文档"
 ],
 "pindex": [
  "NVIDIA GPU Gems · 自然效果",
  "https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects",
  "书籍"
 ],
 "pix": [
  "Microsoft · PIX on Windows",
  "https://devblogs.microsoft.com/pix/introduction/",
  "文档"
 ],
 "post": [
  "Epic · 后处理材质",
  "https://dev.epicgames.com/documentation/unreal-engine/post-process-materials-in-unreal-engine",
  "文档"
 ],
 "prob": [
  "PBRT 第四版 · 蒙特卡洛积分",
  "https://pbr-book.org/4ed/Monte_Carlo_Integration",
  "书籍"
 ],
 "py": [
  "Python 官方中文教程",
  "https://docs.python.org/zh-cn/3/tutorial/",
  "课程"
 ],
 "quat": [
  "Ben Eater · 四元数交互演示",
  "https://eater.net/quaternions",
  "课程"
 ],
 "renderdoc": [
  "RenderDoc · 首次抓帧",
  "https://renderdoc.org/docs/getting_started/quick_start.html",
  "文档"
 ],
 "ribbon": [
  "Epic · Niagara 拖尾",
  "https://dev.epicgames.com/documentation/en-us/unreal-engine/how-to-create-a-ribbon-effect-in-niagara-for-unreal-engine",
  "文档"
 ],
 "rig": [
  "Blender · 蒙皮",
  "https://docs.blender.org/manual/en/3.1/animation/armatures/skinning/index.html",
  "文档"
 ],
 "rt": [
  "Real-Time Rendering · 教材配套资源",
  "https://kesen.realtimerendering.com/~realtin4/index.html",
  "书籍"
 ],
 "rust": [
  "Epic · 创建和使用材质实例",
  "https://dev.epicgames.com/documentation/zh-cn/unreal-engine/creating-and-using-material-instances-in-unreal-engine",
  "文档"
 ],
 "samples": [
  "Khronos · Vulkan 示例",
  "https://github.com/KhronosGroup/Vulkan-Samples",
  "源码"
 ],
 "script": [
  "Unity 6 · SRP 原理",
  "https://docs.unity3d.com/6000.0/Documentation/Manual/scriptable-render-pipeline-introduction.html",
  "文档"
 ],
 "shader": [
  "The Book of Shaders · 中文版",
  "https://thebookofshaders.com/?lan=ch",
  "课程"
 ],
 "skin": [
  "Epic · 次表面散射配置",
  "https://dev.epicgames.com/documentation/unreal-engine/subsurface-profile-shading-model-in-unreal-engine?lang=en-US",
  "文档"
 ],
 "sr": [
  "AMD · FSR 2 时序超分",
  "https://gpuopen.com/fidelityfx-superresolution-2/",
  "文档"
 ],
 "ssao": [
  "LearnOpenGL · 屏幕空间遮蔽",
  "https://learnopengl.com/Advanced-Lighting/SSAO",
  "课程"
 ],
 "ssr": [
  "Epic · 屏幕空间反射（UE 4.27）",
  "https://dev.epicgames.com/documentation/en-us/unreal-engine/screen-space-reflections?application_version=4.27",
  "文档"
 ],
 "stl": [
  "Microsoft · C++ 标准库容器",
  "https://learn.microsoft.com/zh-cn/cpp/standard-library/stl-containers?view=msvc-180",
  "文档"
 ],
 "taa": [
  "NVIDIA · 时序抗锯齿综述",
  "https://research.nvidia.com/labs/rtr/publication/yang2020survey/",
  "论文与演讲"
 ],
 "thread": [
  "Microsoft · C++ 互斥量",
  "https://learn.microsoft.com/en-us/cpp/standard-library/mutex",
  "文档"
 ],
 "toon": [
  "Unity · Toon Shader",
  "https://docs.unity3d.com/Packages/com.unity.toonshader@0.11/manual/index.html",
  "文档"
 ],
 "torch": [
  "PyTorch · 深度学习入门",
  "https://docs.pytorch.org/tutorials/beginner/basics/intro.html",
  "课程"
 ],
 "uepipe": [
  "Epic · 虚幻编辑器脚本教程",
  "https://dev.epicgames.com/documentation/zh-cn/unreal-engine/unreal-editor-scripting-tutorials",
  "文档"
 ],
 "unitpass": [
  "Unity 6 · URP 渲染器功能",
  "https://docs.unity3d.com/cn/6000.0/Manual/urp/urp-renderer-feature.html",
  "文档"
 ],
 "unityinst": [
  "Unity · GPU 实例化",
  "https://docs.unity3d.com/cn/2023.2/Manual/GPUInstancing.html",
  "文档"
 ],
 "urp": [
  "Unity 6 · URP 入门",
  "https://docs.unity3d.com/6000.0/Documentation/Manual/urp/urp-introduction.html",
  "文档"
 ],
 "uv": [
  "Blender · UV 操作",
  "https://docs.blender.org/manual/zh-hans/5.4/modeling/meshes/editing/uv.html",
  "文档"
 ],
 "vfx2": [
  "Epic · Niagara 性能与扩展性",
  "https://dev.epicgames.com/documentation/unreal-engine/scalability-and-best-practices-for-niagara",
  "文档"
 ],
 "visual": [
  "Unity · Visual Effect Graph 17",
  "https://docs.unity3d.com/Packages/com.unity.visualeffectgraph@17.0/manual/index.html",
  "文档"
 ],
 "vk": [
  "Khronos · Vulkan 图形管线",
  "https://docs.vulkan.org/tutorial/latest/03_Drawing_a_triangle/02_Graphics_pipeline_basics/00_Introduction.html",
  "文档"
 ],
 "vscode": [
  "Microsoft · C++ 调试",
  "https://learn.microsoft.com/en-us/visualstudio/debugger/getting-started-with-the-debugger-cpp",
  "课程"
 ],
 "vulkan": [
  "Khronos · 多帧同步",
  "https://docs.vulkan.org/tutorial/latest/Synchronization/Frame_in_Flight/01_introduction.html",
  "文档"
 ],
 "water": [
  "NVIDIA GPU Gems · 水体模拟",
  "https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-1-effective-water-simulation-physical-models",
  "书籍"
 ],
 "smaa": [
  "LearnOpenGL · 多重采样抗锯齿",
  "https://learnopengl.com/Advanced-OpenGL/Anti-Aliasing",
  "课程"
 ],
 "oldp": [
  "Epic · 基于物理的材质",
  "https://dev.epicgames.com/documentation/unreal-engine/physically-based-materials-in-unreal-engine?lang=zh-CN",
  "文档"
 ],
 "oldd": [
  "Microsoft · HLSL dot",
  "https://learn.microsoft.com/en-us/windows/win32/direct3dhlsl/dx-graphics-hlsl-dot",
  "文档"
 ],
 "oldn": [
  "Epic · Niagara 快速入门",
  "https://dev.epicgames.com/documentation/zh-cn/unreal-engine/quick-start-for-niagara-effects-in-unreal-engine",
  "文档"
 ],
 "oldv": [
  "Epic · 视图模式",
  "https://dev.epicgames.com/documentation/zh-cn/unreal-engine/viewport-modes-in-unreal-engine",
  "文档"
 ],
 "oldt": [
  "Epic · 在材质中使用透明度",
  "https://dev.epicgames.com/documentation/zh-cn/unreal-engine/using-transparency-in-unreal-engine-materials",
  "文档"
 ]
};
