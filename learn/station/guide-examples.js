'use strict';
const guideExamples={
  "clear": [
    [
      "FirstLight/src/Renderer.cpp  /  19–25",
      "    if (s.stage <= 2) {\n        beginPass(d.width,d.height,d.screen.color.Get(),nullptr);\n        const float sea[] = {.058f,.235f,.275f,1};\n        ctx->ClearRenderTargetView(d.screen.color.Get(),sea);\n        if (s.stage == 2) fullscreen(triangleVS.Get(),trianglePS.Get());\n        return;\n    }",
      "先看第 22 行传入的目标和颜色。第一步只清屏，第二步才加上三角形。"
    ],
    [
      "FirstLight/src/Device.cpp  /  107–109",
      "void Device::present() {\n    check(chain->Present(1,0), \"Present\");\n}",
      "切换到窗口显示的是交换链。把清屏颜色的红通道从 0.058 调到 0.8，再看窗口。"
    ]
  ],
  "triangle": [
    [
      "FirstLight/src/Renderer.cpp  /  50–55",
      "void Renderer::fullscreen(ID3D11VertexShader* vs, ID3D11PixelShader* ps) {\n    ctx->IASetInputLayout(nullptr);\n    ctx->VSSetShader(vs,nullptr,0);\n    ctx->PSSetShader(ps,nullptr,0);\n    ctx->Draw(3,0);\n}",
      "没有绑定顶点布局。下方的教学示例直接用顶点编号查表，Draw 的两个参数是数量和起始编号。"
    ],
    [
      "HLSL 5.0　教学示例 / 可复制保存为 Triangle.hlsl",
      "struct Varying {\n    float4 p : SV_Position;\n    float3 color : COLOR0;\n};\nVarying VS(uint id : SV_VertexID) {\n    float2 p[3] = {float2(0,.75),float2(.8,-.7),float2(-.8,-.7)};\n    float3 c[3] = {float3(1,0,0),float3(0,1,0),float3(0,0,1)};\n    Varying o;\n    o.p = float4(p[id], .5, 1);\n    o.color = c[id];\n    return o;\n}\nfloat4 PS(Varying i) : SV_Target {\n    return float4(i.color, 1);\n}",
      "VS 和 PS 分别作为 vs_5_0 与 ps_5_0 的编译入口。前提是 C++ 已设置视口、输出、三角形列表与正确的剔除状态。试把最后的返回值改成 float4(1,0,0,1)。"
    ]
  ],
  "mesh": [
    [
      "FirstLight/src/Scene.cpp  /  25–29",
      "void Scene::draw(ID3D11DeviceContext* ctx) const {\n    UINT stride = sizeof(Vertex), offset = 0;\n    ctx->IASetVertexBuffers(0,1,vertices.GetAddressOf(),&stride,&offset);\n    ctx->Draw(count,0);\n}",
      "在这段非索引绘制中，count 是顶点数。若使用索引缓冲，绘制入口和计数方式都要跟着换。"
    ],
    [
      "FirstLight/src/Renderer.cpp  /  13–17",
      "    Frame f = makeFrame(s,float(d.width),float(d.height));\n    ctx->UpdateSubresource(constants.Get(),0,nullptr,&f,0,0);\n    ctx->VSSetConstantBuffers(0,1,constants.GetAddressOf());\n    ctx->PSSetConstantBuffers(0,1,constants.GetAddressOf());\n    ctx->IASetPrimitiveTopology(D3D11_PRIMITIVE_TOPOLOGY_TRIANGLELIST);",
      "帧参数先更新，再分别绑定到顶点与像素阶段的第 0 个常量缓冲槽。"
    ],
    [
      "FirstLight/shaders/Island.hlsl  /  33–42",
      "Surface IslandVS(Vertex v) {\n    Surface o;\n    o.world = animatedPosition(v);\n    o.position = mul(float4(o.world,1),viewProjection);\n    o.normal = v.normal;\n    if (v.kind == 1) o.normal.xy = spin(o.normal.xy);\n    o.albedo = v.albedo;\n    o.kind = v.kind;\n    return o;\n}",
      "顶点的空间位置带 w = 1。位置绕轴转时，法线只跟着旋转，不跟着平移。"
    ]
  ],
  "depth": [
    [
      "FirstLight/src/Renderer.cpp  /  77–81",
      "    if (s.depth) {\n        auto z = d.zBuffer.depth.Get();\n        ctx->OMSetRenderTargets(1,&color,z);\n        ctx->ClearDepthStencilView(z,D3D11_CLEAR_DEPTH,1,0);\n    }",
      "先画天空，再绑定深度视图并清为 1。比较方式和写入开关另由深度状态决定。"
    ]
  ],
  "light": [
    [
      "FirstLight/shaders/Island.hlsl  /  73–78",
      "    float3 n = normalize(i.normal);\n    float3 base = pow(saturate(i.albedo),2.2);\n    float ndl = saturate(dot(n,toSun));\n    float lit = stage >= 6 ? visibility(i.world,ndl) : 1;\n    float3 ambient = lerp(float3(.19,.16,.15),float3(.41,.54,.69),n.y*.5+.5);\n    float3 color = base * (ambient + float3(1.33,1.14,.88)*ndl*lit);",
      "先只看 ndl。lit 是可见度，ambient 是环境项，最后把三者合成。"
    ]
  ],
  "sun": [
    [
      "FirstLight/shaders/Island.hlsl  /  44–61",
      "Texture2D<float> lightDepth : register(t0);\nSamplerState nearestEdge : register(s0);\n\n// 在光源眼里，离它更近的物体会挡住当前点。\nfloat visibility(float3 p, float ndl) {\n    float4 clip = mul(float4(p,1),sunProjection);\n    float3 q = clip.xyz / clip.w;\n    float2 uv = q.xy * float2(.5,-.5) + .5;\n    if (any(uv < 0) || any(uv > 1) || q.z <= 0 || q.z >= 1) return 1;\n    float receiver = q.z - shadowBias * (1 + 2*(1-ndl));\n    float sum = 0;\n    [unroll] for (int y=-1; y<=1; ++y)\n    [unroll] for (int x=-1; x<=1; ++x) {\n        float nearest = lightDepth.SampleLevel(nearestEdge,uv+float2(x,y)/2048,0);\n        sum += receiver <= nearest ? 1 : 0;\n    }\n    return sum/9;\n}",
      "光源投影后得到 UV。两层循环读取九个位置，逐点比较，再取可见比例。"
    ],
    [
      "FirstLight/src/Renderer.cpp  /  82–85",
      "    if (s.stage >= 6) {\n        ctx->PSSetShaderResources(0,1,shadow.input.GetAddressOf());\n        ctx->PSSetSamplers(0,1,nearest.GetAddressOf());\n    }",
      "注意 C++ 侧资源槽 0 与采样器槽 0 分别对应着色器中的 t0 和 s0。"
    ]
  ],
  "post": [
    [
      "FirstLight/src/Renderer.cpp  /  92–97",
      "void Renderer::postPass() {\n    beginPass(d.width,d.height,d.screen.color.Get(),nullptr);\n    ctx->PSSetShaderResources(0,1,d.hdr.input.GetAddressOf());\n    ctx->PSSetSamplers(0,1,linear.GetAddressOf());\n    fullscreen(fullscreenVS.Get(),postPS.Get());\n}",
      "从窗口目标开始新的一遍，再读前一遍生成的 HDR 纹理。"
    ],
    [
      "FirstLight/shaders/Post.hlsl  /  11–17",
      "float4 PostPS(ScreenPixel i) : SV_TARGET {\n    float3 color = hdr.SampleLevel(linearEdge,i.uv,0).rgb;\n    float2 offset = i.uv*2-1;\n    color *= (1-.13*dot(offset,offset));\n    color *= float3(1.06,1.0,.94)*exposure;\n    return float4(encodeRGB(film(max(color,0))),1);\n}",
      "先把返回值临时换成固定颜色，再逐步恢复采样、曝光和色调映射。"
    ]
  ],
  "motion": [
    [
      "FirstLight-V/shaders/Temporal.hlsl  /  52–61",
      "    float4 clip=mul(float4(world.xyz,1),oldVP);\n    float2 previous=clip.xy/max(clip.w,.00001)*float2(.5,-.5)+.5;\n    // 统一在无抖动坐标中算速度。约定是上一帧位置减当前位置。\n    p.motion=previous-(center-shift/inputSize);\n    float2 oldUV=uv+p.motion;\n    float4 saved=past.SampleLevel(linearClamp,oldUV,0);\n    float dz=abs(saved.a-clip.w)/max(.02,.011*abs(clip.w));\n    bool inside=all(oldUV>=0)&&all(oldUV<=1)&&clip.w>0;\n    p.accept=(valid!=0 && inside && dz<1 && depth<1) ? 1 : 0;\n",
      "用 oldUV 读取历史。历史深度与预期深度相差过多就拒绝，避免把旧叶片带回墙面。"
    ]
  ],
  "occlusion": [
    [
      "FirstLight-IV/shaders/Neural.hlsl  /  48–53",
      "float NeuralPS(ScreenPixel i) : SV_TARGET {\n    Patch f=gatherPatch(int2(i.position.xy));\n    if(f.b.y==0) return 1;\n    float dark=f.a.x+residual(f.a,f.b);\n    return 1-saturate(dark);\n}",
      "先估计暗度，再加上模型预测的修正量。最后用 1 减去暗度。"
    ]
  ],
  "halo": [
    [
      "OrbitBloom/Pyramid.hlsl  /  13–21",
      "// 先提取高亮，避免细发光线和暗背景被平均以后过不了阈值。\nfloat4 PSExtract(float4 pixel : SV_Position) : SV_Target\n{\n    float2 uv = pixel.xy * 2 / resolution;\n    float2 d = .35 / resolution;\n    float3 hot = bright(uv + d) + bright(uv - d)\n               + bright(uv + float2(-d.x,d.y)) + bright(uv + float2(d.x,-d.y));\n    return float4(.25 * hot,1);\n}",
      "bright 在原分辨率取亮部，然后才把四次结果求平均。"
    ]
  ],
  "denoise": [
    [
      "降噪流程　示意",
      "基底 = 高斯滤波(单样本图)\n目标残差 = 64 路参考图 − 基底\n预测残差 = 网络(原色、多尺度均值、局部波动、方向线索)\n输出 = 基底 + 预测残差",
      "目标残差只用于训练。推理时不需要再画一张参考图。"
    ]
  ],
  "market": [
    [
      "按屏幕块筛灯　伪代码",
      "block = pixel / 32 取整\nif 实际数量[block] > 容量:\n    使用全部光源\nelse:\n    只使用候选灯[block]",
      "超出容量时走一条完整路径。先累加表内的灯再遍历全灯会把同一份贡献算两次。"
    ]
  ],
  "gate": [
    [
      "层间过渡　示意",
      "t = saturate((深度 − 过渡起点) / 过渡宽度)\n可见度 = (1 − t) × 本层可见度 + t × 下一层可见度",
      "两级分别比较深度，混合的是可见度。仅在有下一级且两层均覆盖的过渡带执行。"
    ]
  ],
  "bridge": [
    [
      "任务状态　设计示例",
      "建立连接 → 传输模型和贴图 → 核对文件\n→ 请求宿主导入 → 检查依赖和对象 → 回报结果",
      "记录每一步的任务编号和首个失败位置，就能区分网络失败与软件导入失败。"
    ]
  ],
  "record": [
    [
      "同一操作的两种结果　算例",
      "对象模式    原点 X = 1，局部 X = 2，世界 X = 3\n编辑模式    原点 X = 0，局部 X = 3，世界 X = 3",
      "假定没有旋转和缩放，起点为原点 0、顶点局部位置 2。单看终点无法区分这两条路径。"
    ]
  ],
  "transfer": [
    [
      "重心坐标插值　算例",
      "角点 UV    A(0,0)  B(1,0)  C(0,1)\n重心权重   0.50    0.25    0.25\nUV(Q) = 0.5 × A + 0.25 × B + 0.25 × C = (0.25, 0.25)",
      "位置要先落在正确的三角形上。接缝两边可能有不同的 UV，应当读取命中面的角点。"
    ]
  ]
};
