'use strict';
// Each example is ordinary, local JavaScript. Only numeric inputs come from the UI.
const tutorials = {
  // 变量与类型
  '01-01': {
    label: "灰度字节", range: [0.0, 255.0, 128.0, 255.0, 1],
    explain: ["把整数码值除以最大值，得到连续比例。JS 默认以浮点数做除法。", "截掉小数，模拟非负 C++ 整数除法。对比两行，检查灰阶在哪一步消失。"],
    troubleshoot: "把结果存进 float 并不能挽救先发生的整数除法。在 C++ 中先把除数写成 255.0f，再用黑、中灰、白验证。",
    run(x) {
      const ratio = x / 255;
      const integer = Math.trunc(ratio);
      return [ratio, integer];
    }
  },
  // 数组与行跨度
  '01-02': {
    label: "行号（从 0 开始）", range: [0.0, 7.0, 2.0, 5.0, 1],
    explain: ["每行有 3 个 RGB8 像素，净数据 9 字节，按 4 字节对齐后占 12 字节。", "跳过前两列的六个字节，得到本行第三个像素的红通道地址偏移。"],
    troubleshoot: "若下一行错位 3 字节、再下一行错位 6 字节，先核对行跨度。改颜色通道顺序只能处理单个像素内的问题。",
    run(x) {
      const row = x * 12;
      const offset = row + 2 * 3;
      return [row, offset];
    }
  },
  // 指针与引用
  '01-03': {
    label: "当前资源代号", range: [1.0, 6.0, 3.0, 4.0, 1],
    explain: ["模拟创建时记录了代号 3 的借用句柄。资源被替换后，槽位相同也不代表对象还在。", "仅在代号吻合时放行。真实资源表还应检查槽位存在且对象存活。"],
    troubleshoot: "C++ 裸指针不会自动做这个检查。对象销毁后地址数值可能没变，非空也不能证明可用。",
    run(x) {
      const same = x === 3;
      const access = same ? "允许读取" : "借用失效";
      return [same, access];
    }
  },
  // 栈、堆与 RAII
  '01-04': {
    label: "已创建的资源数", range: [0.0, 6.0, 3.0, 5.0, 1],
    explain: ["设加载下一项时失败，数组记录此前成功构造的局部资源。", "用逆序模拟同一作用域正常退出时局部对象的析构次序。"],
    troubleshoot: "真正保证清理的是持有句柄的析构函数。若构造中途抛出异常，未完成构造的对象本身不会析构，要让成员各自管理已取得的资源。",
    run(x) {
      const created = Array.from({length:x},(_,i)=>i+1);
      const release = created.slice().reverse().join(" → ") || "无资源";
      return [created, release];
    }
  },
  // STL 容器
  '01-05': {
    label: "追加前元素数", range: [0.0, 8.0, 4.0, 8.0, 1],
    explain: ["假设 vector 已预留 8 个位置。容量表示无需重新分配时最多能容纳的元素数。", "模拟一次尾部追加。超过容量时，指向旧元素的指针、迭代器和引用都会失效。"],
    troubleshoot: "即使未触发扩容，旧的 end 迭代器也已失效。若在中间插入，还需检查插入点之后的元素。",
    run(x) {
      const capacity = 8;
      const risk = x+1>capacity ? "重新分配" : "原有元素地址保持";
      return [capacity, risk];
    }
  },
  // 拷贝与移动
  '01-06': {
    label: "顶点数量", range: [100.0, 10000.0, 1000.0, 2500.0, 100.0],
    explain: ["设每个顶点占 32 字节，先估计整块有效数据大小。", "假设三个接口各深拷贝一次，累计复制多少字节？移动可接管存储时能避免这部分复制。"],
    troubleshoot: "std::move 只把表达式转换成可移动的形式。若参数为 const 或接口只提供复制，仍可能深拷贝。应检查实际构造调用。",
    run(x) {
      const payload = x*32;
      const copied = payload*3;
      return [payload, copied];
    }
  },
  // 复杂度与缓存
  '01-07': {
    label: "访问步长（浮点数个数）", range: [1.0, 32.0, 1.0, 16.0, 1],
    explain: ["从对齐地址开始读取 8 个 float，假设每个占 4 字节。", "按每条 64 字节的示例缓存行分组，统计不同的行数。"],
    troubleshoot: "这是触达的行数，不等于缓存未命中次数。要验证真实耗时，固定数据大小、优化等级和总读取次数。",
    run(x) {
      const addresses = Array.from({length:8},(_,i)=>i*x*4);
      const lines = new Set(addresses.map(v=>Math.floor(v/64))).size;
      return [addresses, lines];
    }
  },
  // 线程与互斥
  '01-08': {
    label: "等待线程数", range: [1.0, 8.0, 2.0, 5.0, 1],
    explain: ["模拟最坏交错。所有线程先读到旧计数 10，然后分别准备把 11 写回。", "比较期望值和最后一次覆盖写入，算出丢了几次更新。"],
    troubleshoot: "这是交错模型。C++ 中无同步的冲突读写会造成未定义行为。计数可用原子加，关联的多字段更新通常需要锁或独占分块。",
    run(x) {
      const writes = Array(x).fill(10+1);
      const lost = 10+x-writes.at(-1);
      return [writes, lost];
    }
  },
  // 接口与设计模式
  '01-09': {
    label: "材质编号", range: [0.0, 3.0, 1.0, 3.0, 1],
    explain: ["工厂把场景里保存的编号映射到已注册模型。这里用名字代替构造函数。", "当编号没有登记时明确失败，避免错误地用默认材质掩盖导入问题。"],
    troubleshoot: "增加材质时还要让采样、反射评估与概率密度使用一致的约定。仅注册一个颜色函数不能保证积分正确。",
    run(x) {
      const models = ["漫反射","金属","玻璃"];
      const model = models[x] ?? "报告未知材质";
      return [models, model];
    }
  },
  // 调试越界
  '01-10': {
    label: "横坐标 x", range: [0.0, 18.0, 16.0, 15.0, 1],
    explain: ["在宽 16、高 8 的图里访问第 2 行。线性下标会把越过行尾的访问悄悄带到下一行。", "在当前非负输入范围内同时验证列与总容量。"],
    troubleshoot: "x=16 时下标 48 仍在整个分配区间内，内存检查器未必报警。调试断点要检查二维坐标。",
    run(x) {
      const index = 2*16+x;
      const status = x<16 && index<128 ? "行内有效" : "坐标越界";
      return [index, status];
    }
  },
  // Python 批处理
  '01-11': {
    label: "扫描文件数", range: [1.0, 5.0, 4.0, 5.0, 1],
    explain: ["取目录里的前 x 个示例文件。实际执行时先筛出普通文件。", "把扩展名转换为小写再统计，与 Python 中 suffix.lower() 的目的相同。"],
    troubleshoot: "把子目录名也纳入统计会污染结果。先用只含大小写变体和无后缀文件的小目录验证。",
    run(x) {
      const files = ["a.PNG","b.jpg","c.png","d.exr","e.Png"].slice(0,x);
      const count = files.filter(f=>f.toLowerCase().endsWith(".png")).length;
      return [files, count];
    }
  },
  // 分块渲染
  '01-12': {
    label: "画面宽度（像素）", range: [1.0, 64.0, 35.0, 48.0, 1],
    explain: ["每块宽 16。最后一列不足一整块时也必须安排任务。", "扣掉前面完整列，剩下的是最右一块的有效宽度。"],
    troubleshoot: "用 x%16 直接求末块大小，在整除时会误得 0。用 15、16、17 三个边界值检验。",
    run(x) {
      const columns = Math.ceil(x/16);
      const last = x-(columns-1)*16;
      return [columns, last];
    }
  },
  // 面试 · 所有权
  '01-13': {
    label: "GPU 已完成的围栏值", range: [0.0, 10.0, 6.0, 8.0, 1],
    explain: ["资源最后一次被序号 8 的提交引用。假设只有一条队列，CPU 端也已没有借用者。", "比较已完成序号，只有最后一次使用也已经完成才可复用。"],
    troubleshoot: "CPU 提交返回不代表 GPU 执行完毕。若有多个队列，还要确认每个使用者均已结束。",
    run(x) {
      const lastUse = 8;
      const action = x>=lastUse ? "可以回收" : "延迟回收";
      return [lastUse, action];
    }
  },
  // 向量与长度
  '02-01': {
    label: "水平位移", range: [0.0, 12.0, 3.0, 0.0, 1],
    explain: ["竖直位移固定为 4，勾股定理给出两点间的距离。", "每个分量除以同一个长度，方向不变，模长变成 1。"],
    troubleshoot: "把两个分量各自除以绝对值会破坏比例。两点重合时要先约定零长度的处理策略。",
    run(x) {
      const length = Math.hypot(x,4);
      const direction = [x/length,4/length];
      return [length, direction];
    }
  },
  // 点乘与夹角
  '02-02': {
    label: "光源横向偏移", range: [0.0, 12.0, 3.0, 4.0, 1],
    explain: ["灯在采样点右方 x、上方 4。先求向量模长，把方向和距离拆开。", "法线取 (0,1)，所以 N·L 只剩单位光向量的竖直分量。"],
    troubleshoot: "将灯移远而保持方向，点乘应不变。若亮度意外翻倍，检查是否忘记归一化。距离造成的光衰应另算。",
    run(x) {
      const length = Math.hypot(x,4);
      const cosine = 4/length;
      return [length, cosine];
    }
  },
  // 叉乘与绕序
  '02-03': {
    label: "第三点纵坐标", range: [-4.0, 4.0, 3.0, -2.0, 1],
    explain: ["两条边分别为 (4,0) 和 (1,x)。行列式的符号给出绕序，绝对值对应平行四边形面积。", "三角形只占该平行四边形的一半。比较正负输入时的面积。"],
    troubleshoot: "输入零会得到退化三角形，无法构造有效的单位法线。不要把零向量送入归一化。",
    run(x) {
      const cross = 4*x-0*1;
      const area = Math.abs(cross)/2;
      return [cross, area];
    }
  },
  // 矩阵与基向量
  '02-04': {
    label: "物体原始横坐标", range: [-3.0, 3.0, 1.0, 0.0, 1],
    explain: ["先将点向右平移 2，改变它相对于世界原点的位置。", "再绕世界原点整体放大三倍。平移也因此被放大。"],
    troubleshoot: "把操作调换会得到 3x+2，两种结果相差 4。用原点作为探针最容易定位乘法次序错误。",
    run(x) {
      const translated = x+2;
      const scaled = 3*translated;
      return [translated, scaled];
    }
  },
  // 三角函数与弧度
  '02-05': {
    label: "经过时间（秒）", range: [0.0, 8.0, 1.0, 2.0, 0.25],
    explain: ["周期为 4 秒。先把已经转过的圈数换成弧度。", "半径为 2，余弦控制横坐标，正弦控制纵坐标。"],
    troubleshoot: "角度值直接送入三角函数会导致转速异常。验证一整圈后位置是否回到起点，允许微小浮点误差。",
    run(x) {
      const phase = 2*Math.PI*x/4;
      const point = [2*Math.cos(phase),2*Math.sin(phase)];
      return [phase, point];
    }
  },
  // 齐次坐标
  '02-06': {
    label: "齐次分量 w", range: [0.0, 1.0, 1.0, 0.0, 1],
    explain: ["平移矩阵最后一列为横移 5，作用大小由齐次分量决定。", "输入横分量固定为 2。位置受平移影响，方向不受平移影响。"],
    troubleshoot: "这条规则针对仿射变换。投影之后的 w 还参与透视除法，不能把它强行改回 1。",
    run(x) {
      const shift = 5*x;
      const worldX = 2+shift;
      return [shift, worldX];
    }
  },
  // 法线逆转置
  '02-07': {
    label: "横向缩放", range: [0.5, 4.0, 2.0, 3.0, 0.5],
    explain: ["原切线 (1,1)，法线 (1,−1)。横向缩放的逆转置把法线横分量除以缩放倍数。", "新切线 (x,1) 与新法线点乘应始终为零。"],
    troubleshoot: "如果两者都乘同一个缩放矩阵，点乘会变为 x²−1。零缩放矩阵不可逆，需避免退化。",
    run(x) {
      const normal = [1/x,-1];
      const dot = x*normal[0]+normal[1];
      return [normal, dot];
    }
  },
  // 四元数与插值
  '02-08': {
    label: "两单位四元数的点积", range: [-1.0, 1.0, -0.8, 0.6, 0.1],
    explain: ["点乘为负时把第二个四元数整体取反。q 和 −q 表示同一空间旋转。", "四元数单位球上的夹角是实际最短旋转角的一半，转为度数时需要乘 2。"],
    troubleshoot: "接近 1 时反余弦对误差敏感。实际输入先归一化，再限制到合法范围，避免得到 NaN。",
    run(x) {
      const shortDot = Math.abs(x);
      const angle = 2*Math.acos(shortDot)*180/Math.PI;
      return [shortDot, angle];
    }
  },
  // 导数、梯度与积分
  '02-09': {
    label: "差分步长", range: [0.001, 1.0, 0.1, 0.5, 0.001],
    explain: ["从位置 2 向前挪一步，计算高度函数 h(t)=t² 的变化量。", "除以步长得到割线斜率。展开平方可知它等于 4+x，趋近导数 4。"],
    troubleshoot: "步长极小时相近浮点数相减会损失有效位。再试中心差分，比较两种方法的误差来源。",
    run(x) {
      const rise = (2+x)**2-2**2;
      const slope = rise/x;
      return [rise, slope];
    }
  },
  // 重心坐标
  '02-10': {
    label: "采样点横坐标", range: [0.0, 4.0, 1.0, 3.0, 0.5],
    explain: ["直角三角形两条直角边均长 4，采样点为 (x,1)。先求非原点两顶点的权重。", "三个权重之和是 1。原点权重变负时，采样点已经越过斜边。"],
    troubleshoot: "求出权重后用三个顶点重建位置。若不一致，检查权重与顶点的配对。",
    run(x) {
      const weights = [x/4,1/4];
      const origin = 1-weights[0]-weights[1];
      return [weights, origin];
    }
  },
  // 概率密度
  '02-11': {
    label: "均匀区间宽度", range: [0.25, 2.0, 0.5, 1.25, 0.25],
    explain: ["总概率为 1，矩形密度曲线的高必须是宽度的倒数。", "求随机数落入 [0,0.5] 的概率，只对两个区间重叠部分积分。"],
    troubleshoot: "密度可以大于 1，概率不能大于 1。只比较密度大小而忽略区间长度会得出错误结论。",
    run(x) {
      const density = 1/x;
      const chance = density*Math.min(x,.5);
      return [density, chance];
    }
  },
  // 相机基向量
  '02-12': {
    label: "视线与上方向夹角（度）", range: [0.0, 180.0, 5.0, 0.0, 1],
    explain: ["单位向量叉积长度等于夹角正弦。两方向平行或反平行时，构造的右向量会消失。", "本例把 0.01 作为教学阈值，接近退化时先换一根不平行的轴。"],
    troubleshoot: "切换参考轴也可能引起朝向跳变。连续镜头可保留前一帧基向量并重新正交化。",
    run(x) {
      const length = Math.abs(Math.sin(x*Math.PI/180));
      const choice = length<0.01 ? "换参考轴" : "可以归一化";
      return [length, choice];
    }
  },
  // 面试 · 空间排错
  '02-13': {
    label: "模型旋转角（度）", range: [0.0, 180.0, 90.0, 60.0, 15.0],
    explain: ["局部法线 (1,0) 绕原点旋转到世界空间。", "世界光沿正 X，点乘就是变换后法线的横分量，背面截为零。"],
    troubleshoot: "若结果永远是 1，可能仍在用局部法线与世界光点乘。让模型旋转、灯保持不动，单独显示法线。",
    run(x) {
      const worldN = [Math.cos(x*Math.PI/180),Math.sin(x*Math.PI/180)];
      const light = Math.max(0,worldN[0]);
      return [worldN, light];
    }
  },
  // 剪影与负形
  '03-01': {
    label: "轮廓间隔（原图像素）", range: [0.0, 24.0, 4.0, 16.0, 1],
    explain: ["把原画缩小到八分之一，手臂与躯干间的负形也按同一比例变窄。", "以一个目标像素作为预警。真实辨识度还受对比度和采样相位影响。"],
    troubleshoot: "把图缩小后再看轮廓。若手臂消失，先调整动作间距，局部加纹理通常帮不上忙。",
    run(x) {
      const gap = x/8;
      const check = gap<1 ? "可能粘连" : "值得检查缩略图";
      return [gap, check];
    }
  },
  // 明度与素描
  '03-02': {
    label: "归一化明度", range: [0.0, 1.0, 0.55, 0.85, 0.05],
    explain: ["把连续明度分为三段。输入为 1 时要限制下标，避免访问第四段。", "为三个区间各选一个代表灰，模拟三大面概括。"],
    troubleshoot: "分界采用等距只是练习。若脸被切成零碎斑点，重新按光照关系合并相近的面。",
    run(x) {
      const band = Math.min(2,Math.floor(x*3));
      const gray = [.15,.48,.82][band];
      return [band, gray];
    }
  },
  // 色相、饱和度与明度
  '03-03': {
    label: "从红向绿的混合比例", range: [0.0, 1.0, 0.5, 1.0, 0.05],
    explain: ["保持线性 R 与 G 之和为 1，蓝色固定为零。", "在线性 sRGB 中取相对亮度。绿色分量对结果的权重更高。"],
    troubleshoot: "在经过显示编码的像素上直接应用同一式子会混淆两种量。检查取色器返回值的空间。",
    run(x) {
      const rgb = [1-x,x,0];
      const luma = .2126*rgb[0]+.7152*rgb[1];
      return [rgb, luma];
    }
  },
  // 透视与消失点
  '03-04': {
    label: "道路纵深（米）", range: [2.0, 40.0, 10.0, 20.0, 2.0],
    explain: ["针孔相机焦距为 500 像素。相似三角形给出每米对应的屏幕尺寸。", "道路实际宽 6 米，越远的横截面在画面里越窄，两侧趋向消失点。"],
    troubleshoot: "若远处道路反倒变宽，先核对前向距离的正负以及是否做了透视除法。",
    run(x) {
      const scale = 500/x;
      const width = 6*scale;
      return [scale, width];
    }
  },
  // 三分法与视觉重心
  '03-05': {
    label: "主体中心横坐标（像素）", range: [0.0, 1200.0, 400.0, 900.0, 50.0],
    explain: ["把 1200 像素宽的画面三等分，得到两条竖向辅助线。", "取到最近辅助线的像素距离，辅助检查两张构图的主体位置。"],
    troubleshoot: "距离为零不代表构图最佳。人物向右看时比较左右两处落点，观察视线前方的留白。",
    run(x) {
      const guides = [1200/3,1200*2/3];
      const distance = Math.min(...guides.map(g=>Math.abs(g-x)));
      return [guides, distance];
    }
  },
  // 主光、补光与轮廓光
  '03-06': {
    label: "补光强度", range: [1.0, 10.0, 2.0, 5.0, 1],
    explain: ["简化为主光 8 只照亮面，补光均匀照到两面，在线性空间相加。", "以亮面除以只收到补光的暗面。提高补光时光比逐渐减小。"],
    troubleshoot: "暗部过平时先降低补光，再看是否需要轮廓光。全局拉低曝光不会改变此线性光比。",
    run(x) {
      const lit = 8+x;
      const contrast = lit/x;
      return [lit, contrast];
    }
  },
  // 软硬边与光源尺寸
  '03-07': {
    label: "灯面宽度（米）", range: [0.1, 4.0, 1.0, 2.0, 0.1],
    explain: ["在距离 3 米的轴线上观察面光源，先把灯面宽度分到中心线两侧。", "三角关系得到半角，乘二得完整的表观角宽。"],
    troubleshoot: "同一尺寸的灯移远后会显得更小。判断阴影硬度时要一起记录距离和尺寸。",
    run(x) {
      const half = x/2;
      const angle = 2*Math.atan(half/3)*180/Math.PI;
      return [half, angle];
    }
  },
  // 冷暖与空间层次
  '03-08': {
    label: "雾的透射比例", range: [0.0, 1.0, 0.4, 0.8, 0.1],
    explain: ["物体原色偏暖，设空气散射颜色为 (0.4,0.6,0.9)。", "按透射比例保留物体颜色，再把失去的比例分配给雾色。"],
    troubleshoot: "若所有远景都偏蓝，检查雾色参数是否写死。替换成日落天空的暖色，重新比较层次。",
    run(x) {
      const near = [.8,.3,.1];
      const far = near.map((c,i)=>c*x+[.4,.6,.9][i]*(1-x));
      return [near, far];
    }
  },
  // 线性工作流
  '03-09': {
    label: "sRGB 通道码值", range: [0.0, 255.0, 128.0, 255.0, 1],
    explain: ["先把 8 位颜色转换到 0 至 1，数值仍处于显示编码空间。", "按 sRGB 分段函数解码。128 对应约 0.216 的线性值。"],
    troubleshoot: "法线贴图的 128 本应代表接近零的方向分量。误做颜色解码会把它推向明显的负方向。",
    run(x) {
      const s = x/255;
      const linear = s<=.04045?s/12.92:((s+.055)/1.055)**2.4;
      return [s, linear];
    }
  },
  // 材质观察
  '03-10': {
    label: "高光幂指数", range: [1.0, 64.0, 16.0, 32.0, 1],
    explain: ["对简化高光 cos(θ)ⁿ 求半峰值角，先把 0.5 开 n 次方。", "再求反余弦，得到从中心到半峰值处的角距离。"],
    troubleshoot: "这是幂函数模型的形状测量。灯越大也会让高光越宽，拍材质对照时固定光源。",
    run(x) {
      const halfCos = .5**(1/x);
      const degrees = Math.acos(halfCos)*180/Math.PI;
      return [halfCos, degrees];
    }
  },
  // 曝光对照
  '03-11': {
    label: "曝光补偿（EV）", range: [-3.0, 4.0, 1.0, 3.0, 0.5],
    explain: ["阴影、中间调、高光分别乘以曝光倍率。每升一档，三者都翻倍。", "假设直接把超过 1 的输出截白，统计失去层次的区域。"],
    troubleshoot: "若两个高光都变白，检查裁切之前的 HDR 值。真实色调映射可能压缩亮部，曲线要单独记录。",
    run(x) {
      const hdr = [.08,.4,1.2].map(v=>v*2**x);
      const clipped = hdr.filter(v=>v>=1).length;
      return [hdr, clipped];
    }
  },
  // 构图复盘
  '03-12': {
    label: "主体亮度", range: [0.0, 1.0, 0.7, 0.25, 0.05],
    explain: ["把主体放到三块不同亮度的背景上，估计各自的局部明度差。", "找出明度差最大的背景序号，作为黑白小稿的候选。"],
    troubleshoot: "这只衡量局部明度差。把候选图缩小，再检查方向线、面积和其他亮点是否抢夺焦点。",
    run(x) {
      const differences = [.15,.5,.8].map(v=>Math.abs(x-v));
      const best = differences.indexOf(Math.max(...differences))+1;
      return [differences, best];
    }
  },
  // 面试 · 美术判断
  '03-13': {
    label: "暗面反射亮度", range: [0.05, 0.8, 0.4, 0.2, 0.05],
    explain: ["亮面固定为 0.8，比较亮暗面之间的线性比值。", "取以 2 为底的对数，得到两者相差的曝光档数。"],
    troubleshoot: "若两处同时降低一档后差值没变，灰平感可能来自局部光比。先核对显示曲线，再改灯光。",
    run(x) {
      const ratio = .8/x;
      const stops = Math.log2(ratio);
      return [ratio, stops];
    }
  },
  // 模型、观察与投影
  '04-01': {
    label: "相机前进距离（米）", range: [0.0, 9.0, 4.0, 8.0, 1],
    explain: ["物体在世界前方 10 米。观察变换先减去相机位置，得到正向距离。", "相机焦距归一为 1，点偏右 2 米，投影横坐标由相似三角形得到。"],
    troubleshoot: "结果超过 1 时点跑出右侧边界。相机离点越近，横向偏差被放大得越多。",
    run(x) {
      const depth = 10-x;
      const ndc = 2/depth;
      return [depth, ndc];
    }
  },
  // 裁剪与透视除法
  '04-02': {
    label: "线段终点深度", range: [1.0, 9.0, 4.0, 7.0, 1],
    explain: ["线段从深度 0.5 走到 x，近平面深度为 1。求抵达近平面时走过的比例。", "起点横坐标 −2，终点为 2。用相同比例生成交点横坐标。"],
    troubleshoot: "同一条边上的其他顶点属性也要在裁剪阶段正确生成。直接删掉外侧顶点会改变轮廓。",
    run(x) {
      const t = (1-.5)/(x-.5);
      const cutX = -2+t*4;
      return [t, cutX];
    }
  },
  // 光栅化与覆盖
  '04-03': {
    label: "样本横坐标", range: [0.0, 6.0, 2.0, 5.0, 1],
    explain: ["从 (4,4) 到 (8,8) 的有向直线，以 (x,2) 为采样点。计算二维叉积。", "假设 Y 向上。对三条有向边重复，交集给出三角形覆盖。"],
    troubleshoot: "Y 向下的屏幕坐标会翻转结果。共享边上的点要按统一规则只归给一个三角形。",
    run(x) {
      const det = 4*(2-4)-4*(x-4);
      const side = det>0?"左侧":det<0?"右侧":"边上";
      return [det, side];
    }
  },
  // 深度与混合
  '04-04': {
    label: "前景不透明度", range: [0.0, 1.0, 0.5, 0.25, 0.05],
    explain: ["前景红通道为 0.8，先乘前景不透明度。", "背景红通道为 0.2，只保留未被遮住的比例。"],
    troubleshoot: "若输入已预乘透明度，不应再乘一次。黑边常来自纹理存储和混合因子不一致。",
    run(x) {
      const front = .8*x;
      const result = front+.2*(1-x);
      return [front, result];
    }
  },
  // MSAA 与锯齿
  '04-05': {
    label: "四个样本中被覆盖的数量", range: [0.0, 4.0, 3.0, 1.0, 1],
    explain: ["把覆盖样本转换为几何覆盖率。这个例子采用四个等权样本。", "前景亮度 0.9、背景 0.1，在线性空间平均。"],
    troubleshoot: "增加几何覆盖测试不能自动修正高频法线图导致的高光闪烁。分别关掉纹理与 MSAA 做对照。",
    run(x) {
      const fraction = x/4;
      const resolved = .9*fraction+.1*(1-fraction);
      return [fraction, resolved];
    }
  },
  // 透视正确插值
  '04-06': {
    label: "远端齐次 w", range: [1.0, 8.0, 2.0, 4.0, 1],
    explain: ["屏幕中点的两端权重各为 0.5，属性分别是 0 和 1。先对属性除以各自的 w。", "再除以插值后的 1/w。远端越远，它在空间里的贡献越小。"],
    troubleshoot: "把屏幕中点固定为纹理中点会让斜面花纹滑动。两个 w 相等时，公式应退化成普通线性插值。",
    run(x) {
      const weighted = .5*0/1+.5*1/x;
      const attribute = weighted/(.5/1+.5/x);
      return [weighted, attribute];
    }
  },
  // 贝塞尔曲线
  '04-07': {
    label: "曲线参数", range: [0.0, 1.0, 0.25, 0.5, 0.05],
    explain: ["三个控制点高度为 0、2、0。分别在前后两条控制边内插值。", "在两条中间结果之间再插值一次，即得到二次曲线高度。"],
    troubleshoot: "控制点决定切线走向，中间控制点一般不在曲线上。检查端点是否精确过首尾两个控制点。",
    run(x) {
      const pair = [2*x,2*(1-x)];
      const height = pair[0]*(1-x)+pair[1]*x;
      return [pair, height];
    }
  },
  // 曲面与法线
  '04-08': {
    label: "曲面横向参数 u", range: [-2.0, 2.0, 1.0, -0.5, 0.25],
    explain: ["取曲面 P=(u,v,u²)，对 u 求偏导，得到沿横向的切线。", "另一条切线为 (0,1,0)。按 u 再 v 的顺序叉乘，得到未归一化法线。"],
    troubleshoot: "将结果与两根切线分别点乘检查垂直性。光照前还要归一化，否则坡度会额外改变亮度。",
    run(x) {
      const tangent = [1,0,2*x];
      const normal = [-tangent[2],0,tangent[0]];
      return [tangent, normal];
    }
  },
  // 网格处理
  '04-09': {
    label: "平滑权重", range: [0.0, 1.0, 0.5, 1.0, 0.1],
    explain: ["周围四个顶点的高度平均为 2，中心顶点原高度为 6。", "按权重把中心移向邻域平均。权重为零时不动，为一时完全贴近平均。"],
    troubleshoot: "重复更新会抹掉尖锐特征。单次迭代应从同一份旧顶点数据读邻居，避免遍历顺序影响结果。",
    run(x) {
      const mean = (0+2+4+2)/4;
      const height = 6+x*(mean-6);
      return [mean, height];
    }
  },
  // 关键帧与动画曲线
  '04-10': {
    label: "动画时间（秒）", range: [0.0, 2.0, 0.5, 1.5, 0.1],
    explain: ["动画总长 2 秒，归一到 0 至 1。", "使用两端速度为零的三次插值，位移为 4 米。与匀速 4t 在中点相遇。"],
    troubleshoot: "只看首尾帧无法判断运动质感。比较四分之一时刻的位置，以及接近终点时每帧位移。",
    run(x) {
      const t = x/2;
      const position = 4*t*t*(3-2*t);
      return [t, position];
    }
  },
  // 线性混合蒙皮
  '04-11': {
    label: "第二根骨骼权重", range: [0.0, 1.0, 0.25, 0.5, 0.05],
    explain: ["同一顶点经过两套骨骼矩阵后横坐标为 2 和 6。权重总和固定为 1。", "把两次变换后的点按权重相加，权重越大越靠近第二个位置。"],
    troubleshoot: "若整体被拉向原点，检查权重是否遗漏、是否使用逆绑定矩阵，以及坐标空间是否一致。",
    run(x) {
      const jointA = 2*(1-x);
      const position = jointA+6*x;
      return [jointA, position];
    }
  },
  // 物理模拟与步长
  '04-12': {
    label: "积分步长（秒）", range: [0.01, 0.5, 0.1, 0.2, 0.01],
    explain: ["单位质量弹簧从位移 1、速度 0 开始，刚度 25。先用加速度更新速度。", "半隐式欧拉用更新后的速度推进位置。大步长会一次跨过平衡点很远。"],
    troubleshoot: "过零本身不说明发散。比较多步后的最大振幅和总能量，保持模拟总时间相同。",
    run(x) {
      const velocity = 0-25*1*x;
      const position = 1+velocity*x;
      return [velocity, position];
    }
  },
  // 面试 · 黑屏排查
  '04-13': {
    label: "裁剪横坐标", range: [-4.0, 4.0, 3.0, 1.0, 1],
    explain: ["假设 w=2 且其余维度均合法，观察单个点的透视除法。", "只检查左右平面，随后还需检查深度、视口和剔除。"],
    troubleshoot: "这是单点诊断。三角形有顶点落在范围外时仍可能覆盖视口，不能据此直接剔除。",
    run(x) {
      const ndc = x/2;
      const visible = Math.abs(ndc)<=1?"在横向范围内":"超出横向范围";
      return [ndc, visible];
    }
  },
  // 顶点与片元
  '05-01': {
    label: "三角形边上的插值比例", range: [0.0, 1.0, 0.5, 0.25, 0.05],
    explain: ["两端单位法线为 (1,0) 和 (0,1)，插值结果在中间会变短。", "片元重新归一化后再和向上光源点乘。比较这个值与未归一化的纵分量。"],
    troubleshoot: "高光在三角形接缝处变暗时，把法线长度单独输出。归一化应该在插值之后再做一次。",
    run(x) {
      const normal = [1-x,x];
      const light = normal[1]/Math.hypot(...normal);
      return [normal, light];
    }
  },
  // HLSL 语义
  '05-02': {
    label: "裁剪空间横坐标", range: [-2.0, 2.0, 1.0, -1.0, 0.5],
    explain: ["假设裁剪位置 w 为 2，先得到标准化设备坐标。", "把 [−1,1] 映射到 800 像素宽的视口边界。"],
    troubleshoot: "最右边界为 800，最后一列整数下标是 799。不要把视口边界直接当数组下标。",
    run(x) {
      const ndc = x/2;
      const pixel = (ndc+1)*.5*800;
      return [ndc, pixel];
    }
  },
  // GLSL 与向量
  '05-03': {
    label: "输入红通道", range: [0.0, 1.0, 0.2, 0.6, 0.1],
    explain: ["取一个测试颜色，故意让三个分量不同，便于辨别通道顺序。", "按蓝、绿、红重新排列，对应 GLSL 的 .bgr。"],
    troubleshoot: "用灰图检查通道交换很难看出问题，改用纯红、纯蓝以及非对称的测试像素。",
    run(x) {
      const rgb = [x,.5,.8];
      const bgr = [rgb[2],rgb[1],rgb[0]];
      return [rgb, bgr];
    }
  },
  // 纹理与采样器
  '05-04': {
    label: "纹理横坐标", range: [-2.0, 2.0, -0.2, 1.25, 0.05],
    explain: ["向下取整得到 UV 位于第几个平铺块，负数同样适用。", "去掉整数部分，剩下 0 至 1 之间的位置。"],
    troubleshoot: "JS 的余数运算对负输入可能得到负值。实际着色时让采样器重复寻址，避免手工截断破坏导数。",
    run(x) {
      const tile = Math.floor(x);
      const wrapped = x-tile;
      return [tile, wrapped];
    }
  },
  // 插值与遮罩
  '05-05': {
    label: "遮罩权重", range: [0.0, 1.0, 0.25, 0.75, 0.05],
    explain: ["先计算两层表面的粗糙度差。", "起点加上差值的指定比例，即 lerp 的几何意义。"],
    troubleshoot: "遮罩若被当成 sRGB 读取，中灰不会落在两端中点。先单独显示遮罩再排查材质。",
    run(x) {
      const delta = .9-.1;
      const roughness = .1+x*delta;
      return [delta, roughness];
    }
  },
  // 屏幕导数
  '05-06': {
    label: "相邻像素 UV 差值", range: [0.001, 0.032, 0.008, 0.016, 0.001],
    explain: ["一张宽 1024 的图，沿屏幕水平方向每像素跨过的纹素数。", "每升一级 mip，尺寸减半。以二为底的对数给出一维近似层级。"],
    troubleshoot: "实际硬件还考虑另一方向梯度和过滤设置。纹理接缝突然模糊时检查是否先对 UV 取了小数。",
    run(x) {
      const footprint = x*1024;
      const mip = Math.max(0,Math.log2(footprint));
      return [footprint, mip];
    }
  },
  // 距离场 SDF
  '05-07': {
    label: "采样点横坐标", range: [-6.0, 6.0, 3.0, 0.0, 1],
    explain: ["固定采样点纵坐标为 4，求到原点的距离。", "减去圆半径 5，得到圆内为负、圆外为正的带符号距离。"],
    troubleshoot: "只用距离平方减半径平方也能判断内外，却不能直接拿来计算等宽描边。",
    run(x) {
      const radius = Math.hypot(x,4);
      const sdf = radius-5;
      return [radius, sdf];
    }
  },
  // 程序噪声
  '05-08': {
    label: "格点间的位置", range: [0.0, 1.0, 0.25, 0.5, 0.05],
    explain: ["把线性参数改为两端斜率为零的平滑权重。", "在两个固定噪声格点 0.2 和 0.8 之间插值。"],
    troubleshoot: "每帧重新产生随机格点会造成跳动。固定格点种子，只移动采样位置。",
    run(x) {
      const blend = x*x*(3-2*x);
      const noise = .2+(.8-.2)*blend;
      return [blend, noise];
    }
  },
  // Compute Shader
  '05-09': {
    label: "有效像素宽度", range: [1.0, 129.0, 65.0, 128.0, 1],
    explain: ["每组横向 8 个线程，最后一组可能只有部分线程有效。", "总线程数减去真实像素，得到这行要提前退出的线程数。"],
    troubleshoot: "有组内同步时不能让部分线程在屏障前退出。通过有效标志屏蔽访存，保持同步点一致。",
    run(x) {
      const groups = Math.ceil(x/8);
      const idle = groups*8-x;
      return [groups, idle];
    }
  },
  // 纹理滚动
  '05-10': {
    label: "经过时间（秒）", range: [0.0, 10.0, 3.0, 6.0, 0.25],
    explain: ["起始 U 为 0.1，采样坐标每秒向右移动 0.2。", "取周期内的局部坐标。相隔 5 秒的结果应基本相同。"],
    troubleshoot: "纹理看起来向左移动是因为固定屏幕点在读取右边的内容。要反转画面运动方向，改变速度符号。",
    run(x) {
      const sample = .1+.2*x;
      const u = sample-Math.floor(sample);
      return [sample, u];
    }
  },
  // 着色器排错
  '05-11': {
    label: "法线单分量", range: [-1.0, 1.0, -0.5, 0.8, 0.1],
    explain: ["把包含负值的区间平移到 [0,2]，避免显示时直接截黑。", "压到 [0,1]，作为一个颜色通道输出。"],
    troubleshoot: "调试图经过色调映射或显示编码后，屏幕取色未必等于原始值。应读取渲染目标中的数据。",
    run(x) {
      const shifted = x+1;
      const encoded = shifted/2;
      return [shifted, encoded];
    }
  },
  // 跨语言移植
  '05-12': {
    label: "移植前的标量", range: [-2.0, 2.0, 1.5, -0.5, 0.1],
    explain: ["先限制下界，排除负数。", "再限制上界。对有限标量，这与 HLSL saturate 及 GLSL clamp(x,0,1) 一致。"],
    troubleshoot: "近似接口对应不代表整段 Shader 等价。还要核对坐标原点、矩阵乘法和采样资源布局。",
    run(x) {
      const lower = Math.max(0,x);
      const clamped = Math.min(lower,1);
      return [lower, clamped];
    }
  },
  // 面试 · GPU 分支
  '05-13': {
    label: "走昂贵分支的线程数", range: [0.0, 32.0, 1.0, 32.0, 1],
    explain: ["假设 32 个线程一组，只要有线程进入昂贵分支，整组就要发出这 12 个指令单位。", "另一路需要 3 个单位，混合分组模型里两段都要发出。"],
    troubleshoot: "这是说明分歧的理想化指令计数。真实耗时还受编译器谓词化、访存和其他线程组影响。",
    run(x) {
      const heavy = x>0?12:0;
      const issued = heavy+(x<32?3:0);
      return [heavy, issued];
    }
  },
  // 辐射量与距离
  '06-01': {
    label: "点光源距离（米）", range: [1.0, 10.0, 2.0, 5.0, 1],
    explain: ["相同立体角覆盖的球面面积随半径平方增大。", "设沿该方向光强为 100 坎德拉，接收面正对光，得到勒克斯。"],
    troubleshoot: "距离翻倍应剩四分之一。若只剩一半，检查是否只除了一次距离，或把长度平方又开了根。",
    run(x) {
      const areaScale = x*x;
      const illuminance = 100/areaScale;
      return [areaScale, illuminance];
    }
  },
  // Lambert 漫反射
  '06-02': {
    label: "表面反照率", range: [0.0, 1.0, 0.6, 0.8, 0.05],
    explain: ["理想漫反射在各出射方向取同一 BRDF。除以 π 是为了补偿半球余弦积分。", "半球积分可写为 2π∫cosθ sinθ dθ，极角从 0 到 π/2，值为 π。反射比例应回到输入。"],
    troubleshoot: "环境辐照度贴图有时已含 1/π。再除一次会让漫反射偏暗，先检查预积分约定。",
    run(x) {
      const brdf = x/Math.PI;
      const reflected = brdf*Math.PI;
      return [brdf, reflected];
    }
  },
  // Phong 与 Blinn–Phong
  '06-03': {
    label: "高光方向误差（度）", range: [0.0, 80.0, 20.0, 40.0, 5.0],
    explain: ["用角度偏差计算两个单位方向的点乘。", "取 16 次幂，离开中心后响应迅速减弱。"],
    troubleshoot: "这里比较的是高光形状，尚未做能量归一化。换用半程向量后不能照搬相同指数去匹配宽度。",
    run(x) {
      const cosine = Math.cos(x*Math.PI/180);
      const highlight = cosine**16;
      return [cosine, highlight];
    }
  },
  // BRDF 与能量
  '06-04': {
    label: "常数 BRDF", range: [0.0, 0.6, 0.4, 0.2, 0.01],
    explain: ["对常数 BRDF 做半球余弦积分。所有方向的贡献相加后为 π 倍。", "被动、无自发光的表面不能把更多能量反射出去。"],
    troubleshoot: "只对比峰值与 1 没有意义。这里能直接乘 π 的前提是 BRDF 与方向无关。",
    run(x) {
      const integral = x*Math.PI;
      const verdict = integral>1?"反射超出入射能量":"未超过上限";
      return [integral, verdict];
    }
  },
  // 金属度工作流
  '06-05': {
    label: "金属度", range: [0.0, 1.0, 0.5, 1.0, 0.05],
    explain: ["以红通道为例，把介质 F₀=0.04 混合到金属反射色 0.8。", "用法向入射的一次近似扣掉镜面部分，再压低金属的漫反射。"],
    troubleshoot: "中间金属度可用于混合区域。若整块纯金属仍有饱满漫反射，排查金属度通道与能量分配。",
    run(x) {
      const specular = .04*(1-x)+.8*x;
      const diffuse = .8*(1-x)*(1-specular);
      return [specular, diffuse];
    }
  },
  // 菲涅耳效应
  '06-06': {
    label: "介质折射率", range: [1.0, 2.5, 1.5, 2.0, 0.05],
    explain: ["从折射率为 1 的空气正入射，先算实数振幅比的绝对值。", "反射能量比例取振幅比的平方。折射率相等时界面反射消失。"],
    troubleshoot: "此式针对无吸收介质的法向入射，金属需要复折射率或测量的反射色。",
    run(x) {
      const amplitude = (x-1)/(x+1);
      const reflectance = amplitude**2;
      return [amplitude, reflectance];
    }
  },
  // 微表面分布 D
  '06-07': {
    label: "感知粗糙度", range: [0.1, 1.0, 0.5, 0.8, 0.05],
    explain: ["采用常见的平方映射，得到 GGX 宽度参数。", "当 N·H=1 时，GGX 分母里的括号化简成 α²，分布峰值为 1/(πα²)。"],
    troubleshoot: "粗糙度接近零时峰值急剧增大。直接采样单点会闪烁，先排查粗糙度下限与过滤。",
    run(x) {
      const alpha = x*x;
      const peak = 1/(Math.PI*alpha**2);
      return [alpha, peak];
    }
  },
  // 几何遮蔽 G
  '06-08': {
    label: "视线与法线点乘", range: [0.0, 1.0, 0.5, 0.2, 0.05],
    explain: ["对各向同性 Smith GGX 单向遮蔽取 α=0.5，代入根号项 α²+(1−α²)cos²θ。", "计算观察方向可见性 G₁，视线从掠射向正视变化时逐渐接近 1。"],
    troubleshoot: "这里仅包含观察方向。完整几何项还取决于入射方向，不能替代场景投影。",
    run(x) {
      const denominator = x+Math.sqrt(.25+.75*x*x);
      const visibility = 2*x/denominator;
      return [denominator, visibility];
    }
  },
  // 环境光照 IBL
  '06-09': {
    label: "粗糙度", range: [0.0, 1.0, 0.35, 0.75, 0.05],
    explain: ["假设预滤波环境图共 9 层，生成时粗糙度与层号线性对应。", "小数部分给出相邻两级间的插值权重。层号 2.8 表示偏向第 3 层。"],
    troubleshoot: "预过滤时若采用另一种映射，采样也必须对应。普通缩小贴图不等于对镜面波瓣做卷积。",
    run(x) {
      const lod = x*8;
      const mix = lod-Math.floor(lod);
      return [lod, mix];
    }
  },
  // 材质球标定
  '06-10': {
    label: "材质球序号（从 0 开始）", range: [0.0, 9.0, 7.0, 4.0, 1],
    explain: ["每行五颗球，取余确定列号。", "输出粗糙度和金属度。粗糙度五档包含两个端点，所以除以 4。"],
    troubleshoot: "固定灯光、相机与环境图再截图。检查第 0 和第 5 颗球是否仅金属度不同。",
    run(x) {
      const column = x%5;
      const settings = [column/4,Math.floor(x/5)];
      return [column, settings];
    }
  },
  // 折射与全反射
  '06-11': {
    label: "玻璃内部入射角（度）", range: [0.0, 90.0, 50.0, 30.0, 1.0],
    explain: ["从玻璃进入空气，折射率比 1.5。根据斯涅尔定律先求折射角正弦。", "正弦大于 1 时不存在实数折射角，应改走反射分支。"],
    troubleshoot: "在调用反正弦之前判断全反射。把所有结果强行截到 1 会错误地产生沿界面传播的光。",
    run(x) {
      const sinT = 1.5*Math.sin(x*Math.PI/180);
      const branch = sinT>1?"全反射":"存在折射方向";
      return [sinT, branch];
    }
  },
  // 多层材质
  '06-12': {
    label: "清漆层反射率", range: [0.0, 1.0, 0.2, 0.5, 0.1],
    explain: ["简化为外层无吸收且进出反射率相同。底层贡献需穿过清漆两次。", "把清漆首次反射与底层反射率 0.6 的往返贡献相加，暂忽略层间多次反射。"],
    troubleshoot: "直接把两层完整反射相加可能超过 1。若材质过亮，先检查穿透因子是否丢失。",
    run(x) {
      const through = (1-x)**2;
      const combined = x+.6*through;
      return [through, combined];
    }
  },
  // 面试 · 材质泛白
  '06-13': {
    label: "重复叠加的环境项数量", range: [0.0, 3.0, 2.0, 1.0, 1],
    explain: ["直接项固定为 0.35，每加入一次同样的环境光就再加 0.4。", "模拟直接裁切。高于 1 的不同输入最终都显示成同一个白色。"],
    troubleshoot: "先检查色调映射前的缓冲，再分开关闭各路环境光。仅压曝光会掩盖重复累加。",
    run(x) {
      const hdr = .35+.4*x;
      const display = Math.min(1,hdr);
      return [hdr, display];
    }
  },
  // 相机射线
  '07-01': {
    label: "射线参数 t", range: [0.0, 5.0, 2.0, 3.0, 0.5],
    explain: ["射线从 (1,2) 出发，方向为 (3,4)，把 t 代入 O+tD。", "终点减去起点，再求长度。方向模长为 5，实际行程是 5t。"],
    troubleshoot: "若阴影检测的距离单位和 t 不同，远处物体可能错误遮光。统一方向长度或换算最大参数。",
    run(x) {
      const point = [1+3*x,2+4*x];
      const travel = Math.hypot(point[0]-1,point[1]-2);
      return [point, travel];
    }
  },
  // 球体求交
  '07-02': {
    label: "射线到球心的侧向距离", range: [0.0, 4.0, 1.0, 3.0, 0.25],
    explain: ["半径 2，球心沿射线方向的投影距离为 5。由勾股关系求半弦长平方。", "负值代表错过球，两根重合时恰好相切。球在前方时先取较小的根。"],
    troubleshoot: "相机在球内时近根可能为负，此时要再试远根。通用实现还要检查 t 的有效范围。",
    run(x) {
      const disc = 2**2-x**2;
      const hit = disc<0?"未命中":5-Math.sqrt(disc);
      return [disc, hit];
    }
  },
  // 三角形求交
  '07-03': {
    label: "交点重心坐标 u", range: [-0.2, 1.0, 0.6, 0.9, 0.1],
    explain: ["固定 v 为 0.25，第三个权重由三者和为 1 推出。", "任一权重为负，交点就越过其对边。"],
    troubleshoot: "此处假设射线已与平面正向相交。近平行、背面剔除与边界容差仍须独立处理。",
    run(x) {
      const weights = [1-x-.25,x,.25];
      const inside = weights.every(w=>w>=0)?"落在面内或边上":"落在三角形外";
      return [weights, inside];
    }
  },
  // 阴影射线
  '07-04': {
    label: "最近交点距着色点（米）", range: [0.0, 6.0, 2.0, 4.0, 0.5],
    explain: ["光源距离 3 米，略微缩短测试线段，避免把终点处的光源表面当成遮挡。", "还要排除紧靠起点的数值自交。这里只给出单一候选交点。"],
    troubleshoot: "固定偏移可能穿过薄片或在大场景中失效。切换场景尺度检查阴影是否漂移。",
    run(x) {
      const end = 3-.001;
      const shadow = x>.001 && x<end?"遮挡":"可见";
      return [end, shadow];
    }
  },
  // 路径吞吐量
  '07-05': {
    label: "表面余弦", range: [0.1, 1.0, 0.4, 0.8, 0.1],
    explain: ["理想漫反射采用余弦加权采样，概率密度与余弦成正比。", "反照率为 0.7，BRDF、余弦和密度代入后，所有非零余弦都得到同一权重。"],
    troubleshoot: "若数值仍随角度变，检查余弦是否乘了两次，或 PDF 是否用了另一个采样策略。",
    run(x) {
      const pdf = x/Math.PI;
      const throughput = (.7/Math.PI)*x/pdf;
      return [pdf, throughput];
    }
  },
  // 蒙特卡洛积分
  '07-06': {
    label: "均匀采样上界", range: [1.0, 6.0, 3.0, 5.0, 1],
    explain: ["在从零到上界的区间均匀采样。积分范围越大，单点的概率密度越小。", "被积函数为常数 2。每次采样的值除以密度，就得到矩形面积。"],
    troubleshoot: "把样本直接平均只得到平均高度。区间长度不是 1 时，积分和平均值不同。",
    run(x) {
      const density = 1/x;
      const estimate = 2/density;
      return [density, estimate];
    }
  },
  // 重要性采样
  '07-07': {
    label: "抽中亮区的概率", range: [0.1, 0.9, 0.5, 0.8, 0.1],
    explain: ["两个离散区域分别贡献 8 和 2。选中哪一项，就把该项除以对应概率。", "真实和为 10，按选择概率加权两种平方偏差，得到单次估计方差。"],
    troubleshoot: "试 0.8，此时两种权重相同。把另一项概率直接降为零会漏掉贡献。",
    run(x) {
      const weights = [8/x,2/(1-x)];
      const variance = x*(weights[0]-10)**2+(1-x)*(weights[1]-10)**2;
      return [weights, variance];
    }
  },
  // 多重重要性采样
  '07-08': {
    label: "光源策略的方向密度", range: [0.0, 4.0, 2.0, 1.0, 0.25],
    explain: ["材质策略在同一方向的密度取 1，每种策略各采一次，采用平方幂启发式。", "光源策略获得这个权重，材质策略获得 1 减它。"],
    troubleshoot: "概率密度必须在同一测度下比较。一个按光源面积、另一个按立体角时不能直接代入。",
    run(x) {
      const den = x*x+1;
      const weight = x*x/den;
      return [den, weight];
    }
  },
  // 俄罗斯轮盘终止
  '07-09': {
    label: "路径存活概率", range: [0.1, 1.0, 0.25, 0.5, 0.05],
    explain: ["当前吞吐量 0.4，继续追踪的样本除以存活概率作为补偿。", "存活和终止两种情况按概率取平均，期望保持 0.4。"],
    troubleshoot: "概率越低，存活路径权重越极端。平均值没有变，噪点却可能更多。",
    run(x) {
      const survivor = .4/x;
      const mean = x*survivor+(1-x)*0;
      return [survivor, mean];
    }
  },
  // BVH 包围盒层次
  '07-10': {
    label: "通过包围盒测试的叶节点数", range: [0.0, 16.0, 3.0, 8.0, 1],
    explain: ["假设每个叶节点恰有 8 个三角形，叶内全部逐个检测。", "与直接测试 16 个叶节点的全部三角形比较，计算跳过的图元测试数。"],
    troubleshoot: "不能把跳过的测试比例直接写成提速比例。包围盒测试、内存访问和构建也需要时间。",
    run(x) {
      const tests = x*8;
      const saved = 16*8-tests;
      return [tests, saved];
    }
  },
  // 面积与立体角
  '07-11': {
    label: "光源采样距离（米）", range: [1.0, 6.0, 2.0, 4.0, 0.5],
    explain: ["在 4 平方米的灯面上均匀采样，每单位面积的概率密度为 0.25。", "固定发光面朝向的绝对余弦为 0.5。用 dω=cosθ·dA/r² 变换密度。"],
    troubleshoot: "掠射时分母很小，必须检查发光面朝向和有效支持域。不能把 PDF 大于 1 当作异常。",
    run(x) {
      const areaPdf = 1/4;
      const solidPdf = areaPdf*x*x/.5;
      return [areaPdf, solidPdf];
    }
  },
  // 采样收敛实验
  '07-12': {
    label: "每像素采样数", range: [1.0, 256.0, 64.0, 16.0, 1],
    explain: ["设每个独立样本标准差为 1，样本均值的方差缩小到 1/x。", "用每个样本 0.2 个时间单位的假设估算代价，同时观察误差与代价。"],
    troubleshoot: "这个代价是教学假设。实测时多跑几个种子，并分开记录场景加载和渲染时间。",
    run(x) {
      const error = 1/Math.sqrt(x);
      const cost = x*.2;
      return [error, cost];
    }
  },
  // 面试 · 亮点噪声
  '07-13': {
    label: "亮点截断阈值", range: [1.0, 100.0, 10.0, 50.0, 1],
    explain: ["假设 1% 的路径贡献为 100，其余都为 1。先裁掉超过阈值的部分。", "按概率求裁切后的均值，对照原始 1.99。"],
    troubleshoot: "亮点减少也可能表示漏掉能量。检查小光源附近的误差和估计偏差，再决定是否接受截断。",
    run(x) {
      const peak = Math.min(100,x);
      const mean = .99+.01*peak;
      return [peak, mean];
    }
  },
  // OpenGL 状态
  '08-01': {
    label: "顶点编号", range: [0.0, 8.0, 2.0, 4.0, 1],
    explain: ["交错顶点包含位置、法线、UV，共 8 个 32 位浮点数，每顶点跨 32 字节。", "先跳过位置与法线的六个分量，得到当前顶点 UV 的字节偏移。"],
    troubleshoot: "若第一个顶点正确、越往后越错，优先检查 stride。若每个都错相同距离，优先查属性偏移。",
    run(x) {
      const base = x*32;
      const offset = base+24;
      return [base, offset];
    }
  },
  // Vulkan 管线
  '08-02': {
    label: "待提交帧号", range: [0.0, 10.0, 3.0, 6.0, 1],
    explain: ["假设有三套每帧资源，用帧号轮换槽位。", "第 3 帧会重用第 0 帧的槽。写入前检查前一次使用对应的围栏。"],
    troubleshoot: "资源槽索引和交换链图像索引含义不同。分别记录，避免在图像获取顺序变化时错配资源。",
    run(x) {
      const slot = x%3;
      const previous = x<3?"首次使用":x-3;
      return [slot, previous];
    }
  },
  // DirectX 12
  '08-03': {
    label: "已完成的队列序号", range: [0.0, 12.0, 5.0, 9.0, 1],
    explain: ["四段上传缓冲按最后一次 GPU 使用的围栏编号登记。", "假设单队列且 CPU 端已经结束写入，统计当前可以回收的段数。"],
    troubleshoot: "等待整条队列空闲也能解决复用问题，却可能损失并行度。先检查即将覆盖的那一段。",
    run(x) {
      const fences = [2,5,9,12];
      const reusable = fences.filter(v=>v<=x).length;
      return [fences, reusable];
    }
  },
  // Metal
  '08-04': {
    label: "后续读取次数", range: [0.0, 4.0, 1.0, 0.0, 1],
    explain: ["假设此颜色附件不会用于显示且没有多重采样解析，只有后续采样可能需要它。", "当没有后续消费者时，结束这遍渲染后允许丢弃内容。"],
    troubleshoot: "先确认该纹理未被调试、截图或其他分支读取。加载动作和存储动作分别决定开始前与结束后是否需要数据。",
    run(x) {
      const needed = x>0;
      const store = needed?"保留结果":"可以丢弃";
      return [needed, store];
    }
  },
  // 前向与延迟
  '08-05': {
    label: "几何缓冲每像素字节", range: [4.0, 32.0, 12.0, 16.0, 4.0],
    explain: ["设一张 1080p 图像，每个像素都要写一遍几何属性。", "写一次再读一次，转换成 MiB。这里仅统计有效数据，不含深度和其他缓冲。"],
    troubleshoot: "用抓帧确认附件格式和采样次数。实际显存流量还受压缩、缓存与分块架构影响。",
    run(x) {
      const pixels = 1920*1080;
      const traffic = 2*pixels*x/1048576;
      return [pixels, traffic];
    }
  },
  // 阴影贴图与级联
  '08-06': {
    label: "阴影深度偏移", range: [0.0, 0.02, 0.002, 0.01, 0.001],
    explain: ["接收面深度 0.506，按小值更近的约定，将测试值向光源略微移动。", "阴影图存储深度 0.5。偏移增大后，当前点可能从阴影变亮。"],
    troubleshoot: "过大的偏移会让真实投影离开物体。要用斜面、薄墙和跨级联边界的镜头检查。",
    run(x) {
      const compare = .506-x;
      const lit = compare<=.5?"通过深度测试":"处于阴影";
      return [compare, lit];
    }
  },
  // SSAO 与 SSR
  '08-07': {
    label: "反射命中的屏幕 U", range: [-0.5, 1.5, 1.2, 0.5, 0.1],
    explain: ["求到左右边界的有符号距离。小于零时屏幕没有该位置的信息。", "在边缘 10% 范围内淡出屏幕反射，剩余权重交给环境探针。"],
    troubleshoot: "坐标合法也可能命中错误表面。加入深度厚度与法线检查，再检查画面边缘。",
    run(x) {
      const margin = Math.min(x,1-x);
      const confidence = Math.max(0,Math.min(1,margin/.1));
      return [margin, confidence];
    }
  },
  // 全局光照 GI
  '08-08': {
    label: "每次反弹保留比例", range: [0.0, 0.95, 0.5, 0.8, 0.05],
    explain: ["假设直接光归一为 1，第一次和第二次反弹按固定比例衰减。", "把截断到两次反弹的间接光与直接光合成。"],
    troubleshoot: "这个标量玩具场景省略了方向与几何。真实 GI 不应把已经包含间接光的缓存再重复加入。",
    run(x) {
      const indirect = x+x*x;
      const total = 1+indirect;
      return [indirect, total];
    }
  },
  // 体积光与雾
  '08-09': {
    label: "雾中距离（米）", range: [0.0, 20.0, 5.0, 10.0, 1],
    explain: ["均匀消光系数为每米 0.2，小段透过率连乘得到指数衰减。", "物体亮度 0.9、雾色 0.3。通过距离调整原物体和介质项的权重。"],
    troubleshoot: "若远处全部变黑，检查是否只保留了衰减、漏掉散射入视线的光。",
    run(x) {
      const transmission = Math.exp(-.2*x);
      const color = .9*transmission+.3*(1-transmission);
      return [transmission, color];
    }
  },
  // TAA 与抖动
  '08-10': {
    label: "运动向量（像素）", range: [-20.0, 20.0, 8.0, -6.0, 1],
    explain: ["当前像素为 100，约定运动为当前减上一帧。反向查找上一帧的位置。", "假设图宽 200，整数下标加半像素后转换成纹理坐标。"],
    troubleshoot: "画面移动时残影向相反方向拖长，先检查速度符号、单位、分辨率与抖动补偿。",
    run(x) {
      const oldX = 100-x;
      const prevU = (oldX+.5)/200;
      return [oldX, prevU];
    }
  },
  // 渲染图与资源寿命
  '08-11': {
    label: "渲染遍编号", range: [1.0, 6.0, 3.0, 5.0, 1],
    explain: ["这张临时图由第 1 遍写入，第 2、3、5 遍读取。", "假设各遍严格顺序执行，当前遍已经完成。检查有无未来读者。"],
    troubleshoot: "若存在异步计算，编号顺序不能证明完成顺序。要检查跨队列同步和最后一个实际消费者。",
    run(x) {
      const readers = [2,3,5];
      const alive = readers.some(r=>r>x)?"仍需保留":"可考虑复用";
      return [readers, alive];
    }
  },
  // 后处理与色调映射
  '08-12': {
    label: "HDR 亮度", range: [0.0, 10.0, 4.0, 1.0, 0.5],
    explain: ["只提取超过单位亮度的部分作为泛光源，在显示裁切前计算。", "用简单 Reinhard 曲线把原始亮度压到小于 1，观察为何先映射再提取会漏掉亮部。"],
    troubleshoot: "图中两行是同一输入的两种处理。实际泛光还需对亮部滤波、合成并最后做显示映射。",
    run(x) {
      const bright = Math.max(0,x-1);
      const mapped = x/(1+x);
      return [bright, mapped];
    }
  },
  // 面试 · API 取舍
  '08-13': {
    label: "CPU 提交时间（毫秒）", range: [2.0, 20.0, 14.0, 6.0, 1],
    explain: ["假设 GPU 固定为 10 ms，CPU 与 GPU 稳态充分重叠。", "设更换提交方式恰好让 CPU 时间减半，计算整帧节约。"],
    troubleshoot: "当 GPU 已经较慢，减少提交时间可能不改变吞吐量。真机上要额外核对等待与队列深度。",
    run(x) {
      const old = Math.max(x,10);
      const gain = old-Math.max(x/2,10);
      return [old, gain];
    }
  },
  // UE5 场景与组件
  '09-01': {
    label: "父组件转角（度）", range: [0.0, 360.0, 90.0, 180.0, 15.0],
    explain: ["子组件在父组件局部 X 轴正向 2 米。将角度转弧度。", "父组件世界位置为 (5,0)，先绕局部原点旋转偏移再加平移。"],
    troubleshoot: "叶片灯绕世界原点飞走时，检查附着时保留了哪种变换，以及网格的枢轴位置。",
    run(x) {
      const radians = x*Math.PI/180;
      const position = [5+2*Math.cos(radians),2*Math.sin(radians)];
      return [radians, position];
    }
  },
  // 蓝图事件
  '09-02': {
    label: "开门后的时间（秒）", range: [0.0, 4.0, 1.0, 3.0, 0.25],
    explain: ["时间轴长度 2 秒，之后保持在终点。", "从暗光 20 线性过渡到 100，模拟蓝图把曲线输出绑定到灯光。"],
    troubleshoot: "关门后再开门出现突跳时，从当前时间轴位置继续或反向播放，不要每次都重置到零。",
    run(x) {
      const t = Math.min(1,x/2);
      const intensity = 20+80*t;
      return [t, intensity];
    }
  },
  // UE5 材质节点
  '09-03': {
    label: "动态实例的发光倍率", range: [0.0, 5.0, 3.0, 0.0, 0.5],
    explain: ["父材质定义灯光色调，运行时实例只改变强度。", "让三个通道一起缩放，保留原色比例。结果可以超过 1，随后进入 HDR 管线。"],
    troubleshoot: "若一排灯一起变亮，检查它们是否持有同一个动态实例。若亮度变化不明显，先固定相机曝光。",
    run(x) {
      const tint = [1,.4,.08];
      const emit = tint.map(c=>c*x);
      return [tint, emit];
    }
  },
  // Unity 场景与材质
  '09-04': {
    label: "共享同一材质的对象数", range: [1.0, 12.0, 4.0, 6.0, 1],
    explain: ["用一个对象模拟被多个渲染器共同引用的材质。", "所有数组项都指向同一个对象，修改它时这些引用都能看到变化。"],
    troubleshoot: "独立外观可以通过实例或对象级参数实现。大量复制会增加内存并可能改变合批结果。",
    run(x) {
      const shared = {tint:0};
      const affected = Array(x).fill(shared).filter(m=>m===shared).length;
      return [shared, affected];
    }
  },
  // URP、HDRP 与 SRP
  '09-05': {
    label: "目标帧率", range: [30.0, 120.0, 60.0, 90.0, 15.0],
    explain: ["先将帧率转换为毫秒预算。", "三套示例配置分别耗时 9、15、24 毫秒，数出满足预算的配置。"],
    troubleshoot: "这些是假设数据，不代表任何管线固有速度。先检查平台与功能支持，再比较同场景实测。",
    run(x) {
      const limit = 1000/x;
      const variants = [9,15,24].filter(t=>t<=limit).length;
      return [limit, variants];
    }
  },
  // Lumen
  '09-06': {
    label: "屏幕追踪置信度", range: [0.0, 1.0, 0.75, 0.25, 0.05],
    explain: ["把屏幕中亮度为 0.8 的估计按置信度加权。", "其余部分由亮度为 0.3 的场景估计补足，演示两种来源不一致时的过渡。"],
    troubleshoot: "这只是置信度混合示意。镜头移动时发生漏光，需对照 Lumen 场景可视化，检查几何和覆盖。",
    run(x) {
      const screen = .8*x;
      const combined = screen+.3*(1-x);
      return [screen, combined];
    }
  },
  // Nanite
  '09-07': {
    label: "物距（米）", range: [1.0, 40.0, 5.0, 20.0, 1],
    explain: ["焦距为 1000 像素，假设简化网格带来 1 厘米横向几何误差。", "用 1 像素阈值示意基于屏幕误差选择细节，未实现引擎内部簇选择。"],
    troubleshoot: "画面变慢时要区分几何、可见性与材质开销。三角形数量减少不保证填充成本也下降。",
    run(x) {
      const pixelError = 1000*.01/x;
      const decision = pixelError>1?"需要更细几何":"可尝试简化";
      return [pixelError, decision];
    }
  },
  // 渲染线程与源码
  '09-08': {
    label: "游戏线程更新后的坐标", range: [0.0, 20.0, 9.0, 15.0, 1],
    explain: ["渲染端拿到坐标为 5 的值副本。此后游戏逻辑可以准备下一次变换。", "比较最新游戏数据和渲染快照。差值反映两份数据属于不同更新时间。"],
    troubleshoot: "如果复制的只是可变对象指针，后台读取仍可能碰到更新中的数据。应明确复制范围与资源释放时机。",
    run(x) {
      const snapshot = {x:5};
      const lag = x-snapshot.x;
      return [snapshot, lag];
    }
  },
  // Shader Graph
  '09-09': {
    label: "遮罩通道值", range: [0.0, 1.0, 0.4, 0.75, 0.05],
    explain: ["输入 A 为蓝色，输入 B 为暖橙色，遮罩作为 Lerp 节点的权重。", "逐通道从 A 走向 B，对照节点图预览。"],
    troubleshoot: "先用常数 0、0.5、1 检查输入顺序，再接真实遮罩。若结果只有两档，检查上游是否用了阈值比较。",
    run(x) {
      const base = [.1,.2,.8];
      const rgb = base.map((c,i)=>c+x*([1,.4,.1][i]-c));
      return [base, rgb];
    }
  },
  // UE5 项目复现
  '09-10': {
    label: "测试球粗糙度", range: [0.0, 1.0, 0.4, 0.8, 0.1],
    explain: ["假设环境预滤波的三档亮度分别为 1、0.6 和 0.2。", "简化为最近层读取。观察随粗糙度变化出现的跳变。"],
    troubleshoot: "真实环境会插值不同层。若镜面反射完全黑，先用有明亮轮廓的已知环境替换空背景。",
    run(x) {
      const env = [1,.6,.2];
      const value = env[Math.round(2*x)];
      return [env, value];
    }
  },
  // Unity 渲染调试
  '09-11': {
    label: "当前帧事件编号", range: [1.0, 5.0, 3.0, 4.0, 1],
    explain: ["按提交顺序记录五个示例绘制事件。", "单步推进时，在透明窗首次出现的位置检查绘制前后的目标内容。"],
    troubleshoot: "列表里有事件不等于输出一定可见。仍需检查深度拒绝、透明度和最终合成是否覆盖了结果。",
    run(x) {
      const events = ["清屏","地形","道具","透明窗","界面"];
      const visible = events.slice(0,x).includes("透明窗")?"已绘制":"尚未绘制";
      return [events, visible];
    }
  },
  // 自定义渲染遍
  '09-12': {
    label: "灰度处理插入位置", range: [0.0, 2.0, 1.0, 2.0, 1],
    explain: ["用两个有序事件代表场景和最后叠加的界面。", "分别把处理放在第一个事件前、两个事件之间或最后。"],
    troubleshoot: "若界面也被去色，先找实际合成这层 UI 的目标。不同画布模式可能不属于同一条渲染路径。",
    run(x) {
      const flow = ["场景","界面"];
      const sequence = [...flow.slice(0,x),"灰度",...flow.slice(x)].join(" → ");
      return [flow, sequence];
    }
  },
  // 面试 · 引擎选择
  '09-13': {
    label: "最低可接受帧率", range: [30.0, 90.0, 60.0, 45.0, 15.0],
    explain: ["四台示例设备在相同画质下的中位帧时，单位为毫秒。", "根据目标帧率统计通过设备数，直接观察目标变化如何影响覆盖率。"],
    troubleshoot: "选型不能只报平均值。记录最低设备、长时间负载、功能缺口和制作人员熟悉度。",
    run(x) {
      const devices = [12,17,21,31];
      const passing = devices.filter(ms=>ms<=1000/x).length;
      return [devices, passing];
    }
  },
  // 材质分层
  '10-01': {
    label: "漆层破损比例", range: [0.0, 1.0, 0.4, 0.8, 0.05],
    explain: ["假设底层为裸金属，涂层为非金属。用同一破损蒙版控制底层显露比例。", "完整漆面较粗糙，裸露金属较光滑。两套参数按同一个蒙版插值。"],
    troubleshoot: "若划痕只变色而反射没有变化，分别预览粗糙度和金属度，检查蒙版方向与通道。",
    run(x) {
      const metal = x;
      const rough = .65*(1-metal)+.22*metal;
      return [metal, rough];
    }
  },
  // 切线空间法线
  '10-02': {
    label: "法线贴图绿色分量", range: [0.0, 1.0, 0.75, 0.25, 0.05],
    explain: ["把纹理通道从 0 到 1 解码到 −1 到 1。", "对相反的切线空间 Y 约定取反，等价于先把绿色改成 1−G。"],
    troubleshoot: "只在已知约定不同的情况下翻转。若接缝仍明显，还要核对导出切线、三角化和贴图颜色空间。",
    run(x) {
      const tangentY = 2*x-1;
      const flipped = -tangentY;
      return [tangentY, flipped];
    }
  },
  // 菲涅耳边缘光
  '10-03': {
    label: "视线与法线点乘", range: [0.0, 1.0, 0.3, 0.7, 0.05],
    explain: ["正对相机的位置得到零，靠近剪影的区域趋近一。", "用四次幂收窄过渡区，在不移动轮廓的前提下控制边光宽度。"],
    troubleshoot: "这是艺术化遮罩。若暗面像自发光，叠加方向或遮蔽限制，并单独预览边缘项。",
    run(x) {
      const edge = 1-x;
      const rim = edge**4;
      return [edge, rim];
    }
  },
  // 卡通明暗
  '10-04': {
    label: "漫反射权重", range: [0.0, 1.0, 0.55, 0.35, 0.05],
    explain: ["把 0.4 到 0.6 映射到过渡带，两侧分别保持暗色与亮色。", "三次插值让过渡带两端斜率为零，比硬切更平滑。"],
    troubleshoot: "过渡带太宽会失去卡通层次。用静帧选主阈值，再用运动镜头调抗闪烁宽度。",
    run(x) {
      const t = Math.max(0,Math.min(1,(x-.4)/.2));
      const smooth = t*t*(3-2*t);
      return [t, smooth];
    }
  },
  // 描边
  '10-05': {
    label: "相邻法线夹角（度）", range: [0.0, 90.0, 45.0, 15.0, 5.0],
    explain: ["用 1 减去相邻单位法线点乘，平面邻居接近零。", "用阈值分离法线变化显著的折痕。"],
    troubleshoot: "法线贴图也会改变方向。若花纹到处出现黑线，换成平滑几何法线，轮廓另用深度差补充。",
    run(x) {
      const difference = 1-Math.cos(x*Math.PI/180);
      const ink = difference>.2?"画线":"保留原色";
      return [difference, ink];
    }
  },
  // 水体波面
  '10-06': {
    label: "波相位（度）", range: [0.0, 360.0, 45.0, 90.0, 15.0],
    explain: ["对高度 h=0.2 sin(2u) 求导，波相位为 2u。这个导数决定水面局部斜率。", "二维切线 (1,斜率) 的垂线为 (−斜率,1)，归一后取横分量。"],
    troubleshoot: "波峰处高度最大但斜率接近零。若倒影在峰顶偏得最远，检查是否把高度直接当法线偏移。",
    run(x) {
      const slope = .4*Math.cos(x*Math.PI/180);
      const normalX = -slope/Math.hypot(slope,1);
      return [slope, normalX];
    }
  },
  // 玻璃与吸收
  '10-07': {
    label: "玻璃厚度（厘米）", range: [0.0, 10.0, 2.0, 5.0, 1],
    explain: ["假设每厘米透过率为 0.8，反求指数衰减系数。", "沿直线路径积分均匀吸收得到透射率，暂时忽略界面与折射。"],
    troubleshoot: "逐厘米减去 0.2 会产生负值。模型放大后颜色异常时先确认世界单位和厚度贴图单位。",
    run(x) {
      const absorb = -Math.log(.8);
      const transmission = Math.exp(-absorb*x);
      return [absorb, transmission];
    }
  },
  // 皮肤与次表面散射
  '10-08': {
    label: "散射混合权重", range: [0.0, 1.0, 0.6, 0.25, 0.05],
    explain: ["邻域三点的漫反射亮度为 0.1、0.9、0.2，用中心加权核得到扩散近似。", "在原始中心值与扩散值之间插值，观察细节对比随散射强度下降。"],
    troubleshoot: "只用来说明局部扩散。真实皮肤需考虑世界尺度、颜色通道和深度边界，不能把镜面高光整张抹平。",
    run(x) {
      const blur = (.1+2*.9+.2)/4;
      const skin = .9*(1-x)+blur*x;
      return [blur, skin];
    }
  },
  // 头发与各向异性
  '10-09': {
    label: "发丝方向偏转角（度）", range: [0.0, 180.0, 60.0, 90.0, 5.0],
    explain: ["以发丝切向 T 和半程向量 H 的夹角为输入。", "用 sin(T,H) 的幂次近似一条纵向高光，观察与普通法线高光的区别。"],
    troubleshoot: "这是对称简化波瓣，无法表现多重散射。先可视化切向，再决定是否需要额外的偏移高光。",
    run(x) {
      const dot = Math.cos(x*Math.PI/180);
      const highlight = Math.sqrt(Math.max(0,1-dot*dot))**12;
      return [dot, highlight];
    }
  },
  // 溶解与烧边
  '10-10': {
    label: "溶解阈值", range: [0.0, 1.0, 0.5, 0.7, 0.01],
    explain: ["固定当前噪声值 0.58，减去不断增加的溶解阈值。", "先检测裁切，再判断是否处于宽度 0.1 的烧边区，余下部分保留。"],
    troubleshoot: "烧边忽粗忽细是因为噪声梯度不均匀。若目标是恒定屏幕宽度，可按局部导数调整阈值带。",
    run(x) {
      const distance = .58-x;
      const zone = distance<0?"裁切":distance<.1?"发光带":"普通表面";
      return [distance, zone];
    }
  },
  // 积雪与坡度
  '10-11': {
    label: "坡度（度）", range: [0.0, 90.0, 30.0, 60.0, 5.0],
    explain: ["世界向上与单位法线的夹角越大，积雪朝向权重越低。", "用 0.5 到 0.9 的区间控制从无雪到积满的过渡。"],
    troubleshoot: "朝向正确也可能位于屋檐下。若要限制遮挡区域，另外引入向上可见性或手绘遮罩。",
    run(x) {
      const up = Math.cos(x*Math.PI/180);
      const snow = Math.max(0,Math.min(1,(up-.5)/.4));
      return [up, snow];
    }
  },
  // 风吹植被
  '10-12': {
    label: "距根部的归一化高度", range: [0.0, 1.0, 0.5, 0.8, 0.1],
    explain: ["把顶点高度平方，让根部保持刚性、顶部更易偏转。", "固定这一帧的风相位和最大位移，得到顶点横向偏移量。"],
    troubleshoot: "草根平移时检查根部权重是否真为零。主渲染与阴影遍都要使用一致的位移。",
    run(x) {
      const weight = x*x;
      const shift = weight*.3*Math.sin(Math.PI/3);
      return [weight, shift];
    }
  },
  // 面试 · 风格还原
  '10-13': {
    label: "目标机帧时（毫秒）", range: [8.0, 32.0, 18.0, 12.0, 1],
    explain: ["本案例把 60 FPS 作为作品演示目标，不作为所有平台的要求。", "剩余预算为负说明当前场景已超目标，不能把全部差额归咎于一个材质。"],
    troubleshoot: "锁定机位，替换为简单材质再测。用前后差异和参考图同时说明优化代价。",
    run(x) {
      const budget = 1000/60;
      const room = budget-x;
      return [budget, room];
    }
  },
  // 系统与发射器
  '11-01': {
    label: "启用的发射器数", range: [1.0, 3.0, 2.0, 3.0, 1],
    explain: ["一次爆炸包含 1 张闪光、80 个火花、12 个烟片。逐层打开。", "假设同一时刻生成，累加得到瞬时粒子数。"],
    troubleshoot: "一个大烟片也可能比几十个小火花更贵。把发射器逐个关闭，同时观察覆盖和 GPU 时间。",
    run(x) {
      const layers = [1,80,12].slice(0,x);
      const peak = layers.reduce((sum,n)=>sum+n,0);
      return [layers, peak];
    }
  },
  // 连续与瞬时发射
  '11-02': {
    label: "额外爆发粒子数", range: [0.0, 200.0, 80.0, 120.0, 10.0],
    explain: ["设连续发射已稳定，每秒 40 个，寿命为 1.5 秒。", "在没有容量限制、同帧无销毁时，加上一次爆发量得到峰值。"],
    troubleshoot: "若实测数量被截断，检查最大粒子数、剔除条件以及初始化阶段是否提前销毁。",
    run(x) {
      const steady = 40*1.5;
      const peak = steady+x;
      return [steady, peak];
    }
  },
  // 生命周期曲线
  '11-03': {
    label: "粒子年龄（秒）", range: [0.0, 2.0, 0.5, 1.0, 0.1],
    explain: ["寿命固定两秒。把年龄归一化，便于不同寿命的粒子共享同一曲线。", "用二次衰减让火星前期保持明亮，末期更快消失。"],
    troubleshoot: "若所有粒子同时闪灭，检查用的是各自年龄还是系统时间。超过寿命后应停止显示。",
    run(x) {
      const age = x/2;
      const alpha = 1-age*age;
      return [age, alpha];
    }
  },
  // 速度与加速度
  '11-04': {
    label: "飞行时间（秒）", range: [0.0, 2.0, 0.5, 1.0, 0.1],
    explain: ["向上初速 10 m/s，恒定向下加速度取 10 m/s²。速度先减小，再变负。", "恒加速度下平均速度等于初末速度均值，乘时间就是相对高度。"],
    troubleshoot: "同一高度可能对应上升和下降两个阶段。按运动方向驱动特效时读速度符号。",
    run(x) {
      const speed = 10-10*x;
      const height = (10+speed)*x/2;
      return [speed, height];
    }
  },
  // 透明与加法混合
  '11-05': {
    label: "烟片不透明度", range: [0.0, 1.0, 0.4, 0.8, 0.1],
    explain: ["烟片亮度 0.1，先乘以透明覆盖权重。", "背景亮度 0.9。普通混合还能压暗被烟挡住的背景。"],
    troubleshoot: "若把第二项换成完整的 0.9，结果只会变亮。检查混合状态能解释黑烟为何像发光雾。",
    run(x) {
      const source = .1*x;
      const composite = source+.9*(1-x);
      return [source, composite];
    }
  },
  // 序列帧贴图
  '11-06': {
    label: "图集帧号", range: [0.0, 15.0, 9.0, 14.0, 1],
    explain: ["4×4 图集按行从零编号，取余求列，整除求行。", "加半格后除以格数，得到该帧中心的归一化 UV。"],
    troubleshoot: "上下颠倒时核对 V 轴原点。若边缘串入邻帧，优先处理留边、缩小层和采样范围。",
    run(x) {
      const cell = [x%4,Math.floor(x/4)];
      const center = cell.map(v=>(v+.5)/4);
      return [cell, center];
    }
  },
  // 软粒子
  '11-07': {
    label: "背景表面距离（米）", range: [4.0, 6.0, 5.2, 4.8, 0.1],
    explain: ["粒子至相机距离为 5 米，取背景线性深度减粒子线性深度。", "用 0.5 米的距离带做交界渐隐，背景更近时权重为零。"],
    troubleshoot: "原始投影深度往往非线性。先用两张已知距离的平面验证线性化，再调过渡带。",
    run(x) {
      const gap = x-5;
      const fade = Math.min(1,Math.max(0,gap/.5));
      return [gap, fade];
    }
  },
  // 向量场与扰动
  '11-08': {
    label: "向量场加速度", range: [0.0, 10.0, 4.0, 8.0, 0.5],
    explain: ["初始速度 2，在四分之一秒内按场强增加速度。", "用指数阻尼削减速度，模拟较平滑的空气阻力。"],
    troubleshoot: "把速度直接设为场值会瞬间抹掉旧动量。改变帧步时检查是否重复乘了时间。",
    run(x) {
      const velocity = 2+x*.25;
      const damped = velocity*Math.exp(-.8*.25);
      return [velocity, damped];
    }
  },
  // 流体网格
  '11-09': {
    label: "网格每边单元数", range: [16.0, 192.0, 64.0, 128.0, 16.0],
    explain: ["立方体网格三个方向同步增加，每边翻倍带来八倍单元。", "假设每单元 4 个 float32 通道并使用两组缓冲，估算 MiB。"],
    troubleshoot: "仅包含示意字段，实际压力求解、边界和临时缓冲会额外占用内存。不要拿此数当显存实测。",
    run(x) {
      const cells = x**3;
      const memory = cells*4*4*2/1048576;
      return [cells, memory];
    }
  },
  // 火焰与烟雾
  '11-10': {
    label: "停止发射后的时间（秒）", range: [0.0, 3.0, 0.5, 2.0, 0.1],
    explain: ["用 0.6 秒把火焰强度降到零，停止新增后仍有一小段余辉。", "烟雾用三秒消散。比较同一时刻两条曲线的差值。"],
    troubleshoot: "若关闭系统时火与烟都突然消失，区分停止生成和立即清除存活粒子。",
    run(x) {
      const flame = Math.max(0,1-x/.6);
      const smoke = Math.max(0,1-x/3);
      return [flame, smoke];
    }
  },
  // 拖尾与轨迹
  '11-11': {
    label: "相邻时刻移动距离（厘米）", range: [1.0, 100.0, 37.0, 80.0, 1],
    explain: ["希望拖尾每段最长 8 厘米，向上取整得到所需段数。", "把距离均分给新段，得到实际间距。"],
    troubleshoot: "瞬移不应强行补出几百段。检测距离突变后切断轨迹，并限制单帧新增点数。",
    run(x) {
      const segments = Math.ceil(x/8);
      const spacing = x/segments;
      return [segments, spacing];
    }
  },
  // Unity VFX Graph
  '11-12': {
    label: "存活帧数", range: [1.0, 120.0, 60.0, 30.0, 1],
    explain: ["假设一批 1000 个粒子各自只需生成一次随机初始朝向。", "若误放到每帧更新阶段，多执行的次数等于粒子量乘多余帧数。"],
    troubleshoot: "希望每帧变化的参数不能全部前移。先区分终生固定的属性和年龄驱动的属性。",
    run(x) {
      const initial = 1000;
      const redundant = initial*(x-1);
      return [initial, redundant];
    }
  },
  // 面试 · 特效预算
  '11-13': {
    label: "每个烟片覆盖屏幕比例", range: [0.05, 1.0, 0.7, 0.25, 0.05],
    explain: ["十个烟片的面积相加，得到平均每个屏幕像素被覆盖的次数。", "忽略深度剔除，估算 1080p 下需处理的片元量。"],
    troubleshoot: "平均覆盖会掩盖局部热点。用复杂度视图定位高重叠区域，再比较缩小烟片和降低数量的效果。",
    run(x) {
      const layers = 10*x;
      const fragments = layers*1920*1080;
      return [layers, fragments];
    }
  },
  // 单位与坐标系
  '12-01': {
    label: "导入倍率", range: [1.0, 100.0, 1.0, 100.0, 1],
    explain: ["测试模型在源软件高 2 米，导出器已换成 200 厘米。", "目标场景按厘米读取，再乘导入倍率。倍率为 100 会造成重复换算。"],
    troubleshoot: "先送入一个已知尺寸的立方体和三轴箭头，用同一配置排查比例、上轴与镜像问题。",
    run(x) {
      const centimeters = 2*100;
      const height = centimeters*x;
      return [centimeters, height];
    }
  },
  // 拓扑与硬边
  '12-02': {
    label: "独立面的数量", range: [1.0, 6.0, 3.0, 6.0, 1],
    explain: ["立方体每个面有四个角，假设所有棱都是硬边，各面不共享法线。", "每面拆成两个三角形，需六个索引。比较属性顶点数和索引数。"],
    troubleshoot: "完整立方体可有 8 个位置、24 套属性、36 个索引。三者属于不同计数口径。",
    run(x) {
      const corners = x*4;
      const indices = x*2*3;
      return [corners, indices];
    }
  },
  // UV 展开与密度
  '12-03': {
    label: "物体表面宽度（米）", range: [0.5, 8.0, 2.0, 4.0, 0.5],
    explain: ["目标纹素密度为每米 256 像素，先算该方向所需像素。", "把像素需求换算成一张 2048 纹理的 UV 宽度比例。"],
    troubleshoot: "还需为图岛间距留空间。若棋盘格在一端被拉伸，应检查局部展开，单纯扩大贴图无济于事。",
    run(x) {
      const required = x*256;
      const fraction = required/2048;
      return [required, fraction];
    }
  },
  // 高低模烘焙
  '12-04': {
    label: "投射距离（毫米）", range: [0.0, 8.0, 2.0, 6.0, 0.5],
    explain: ["示例中目标细节距低模 2 毫米。射线至少要覆盖这个范围。", "假设邻件最小间距为 5 毫米。距离太大时，局部未命中的射线可能碰到别的部件。"],
    troubleshoot: "先单独烘一件。若单件正常、合并出错，再按命名匹配或调整包围壳，检查相交区域。",
    run(x) {
      const reaches = x>=2;
      const risk = !reaches?"距离不足":x>=5?"可能串到邻件":"覆盖目标范围";
      return [reaches, risk];
    }
  },
  // Substance Painter
  '12-05': {
    label: "边缘曲率遮罩", range: [0.0, 1.0, 0.75, 0.2, 0.05],
    explain: ["示例让磨损随凸边权重增加，再乘一个固定的暴露系数。", "通过对比度区间把弱响应归零，突出较明显边缘。"],
    troubleshoot: "用纯黑白查看烘焙图。若边缘位置已经错位，先重烘曲率和法线，再调生成器阈值。",
    run(x) {
      const exposed = x*.8;
      const wear = Math.min(1,Math.max(0,(exposed-.3)/.4));
      return [exposed, wear];
    }
  },
  // LOD 与切换
  '12-06': {
    label: "模型距离（米）", range: [1.0, 50.0, 10.0, 25.0, 1],
    explain: ["相机焦距折算为 1000 像素，物体高度 2 米且正对相机。", "用两个投影高度阈值选择三档模型。这里以像素为单位示意。"],
    troubleshoot: "在阈值附近往返移动，观察是否反复切档。实际项目可加入滞回或淡入淡出。",
    run(x) {
      const height = 1000*2/x;
      const lod = height>=200?0:height>=80?1:2;
      return [height, lod];
    }
  },
  // 通道打包
  '12-07': {
    label: "遮罩通道序号", range: [0.0, 2.0, 1.0, 2.0, 1],
    explain: ["实例资产采用 R 存遮蔽、G 存粗糙度、B 存金属度的约定。", "按选定通道取值，观察把金属度误读到粗糙度时的变化。"],
    troubleshoot: "命名相同也可能采用不同约定。导入前逐通道显示，并检查是否关闭了颜色解码。",
    run(x) {
      const packed = [.85,.32,1];
      const value = packed[x];
      return [packed, value];
    }
  },
  // 骨架与蒙皮
  '12-08': {
    label: "第二个关节的原始权重", range: [0.0, 1.0, 0.6, 0.2, 0.1],
    explain: ["第一关节权重固定为 0.4。删除其他微小权重后，总和可能不再等于 1。", "按总和归一，比较修正前后的两个贡献。"],
    troubleshoot: "真实网格可能没有有效影响，此时总和为零。先报告无权重点，不能直接执行除法。",
    run(x) {
      const sum = .4+x;
      const normalized = [.4/sum,x/sum];
      return [sum, normalized];
    }
  },
  // Houdini 程序化
  '12-09': {
    label: "路灯目标间距（米）", range: [1.0, 10.0, 4.0, 6.0, 1],
    explain: ["长度 30 米的开放路径要求间距不超过给定值，先求需要的段数。", "两端都放灯，开放路径比段数多一个点。"],
    troubleshoot: "闭环的起点和终点是同一点。若按开放曲线处理，会在接缝处生成重叠实例。",
    run(x) {
      const segments = Math.ceil(30/x);
      const lamps = segments+1;
      return [segments, lamps];
    }
  },
  // Blender Python
  '12-10': {
    label: "待扫描网格数量", range: [1.0, 5.0, 4.0, 5.0, 1],
    explain: ["数字表示各网格的 UV 层数，与读取 Blender 对象数据后的结果对应。", "保留所有无 UV 网格的索引，便于对照原对象表。"],
    troubleshoot: "真实脚本先排除相机、空物体和灯，再检查网格。共享数据块的对象要分别报告或明确去重。",
    run(x) {
      const layers = [1,0,2,1,0].slice(0,x);
      const missing = layers.flatMap((n,i)=>n===0?[i]:[]);
      return [layers, missing];
    }
  },
  // Maya Python
  '12-11': {
    label: "选中的模型组数", range: [1.0, 4.0, 2.0, 3.0, 1],
    explain: ["用斜线示意完整路径。不同组都含名为 wheel 的形状节点。", "用短名作为唯一键，计算有多少条完整路径会被覆盖。"],
    troubleshoot: "真实 Maya 层级采用竖线分隔。用 long=True 取完整路径，避免同名节点被误当同一对象。",
    run(x) {
      const paths = Array.from({length:x},(_,i)=>"/group"+i+"/wheel");
      const lost = x-new Set(paths.map(p=>p.split("/").at(-1))).size;
      return [paths, lost];
    }
  },
  // 批量校验与回退
  '12-12': {
    label: "候选贴图数量", range: [1.0, 5.0, 3.0, 5.0, 1],
    explain: ["示例中 0 代表读取失败，不能当成尺寸特别小的合格贴图。", "先判定数据有效，再按最大边长 2048 生成只读报告。"],
    troubleshoot: "对未知项单独给出重新读取步骤。批处理前记录原路径和修改计划，避免报告与实际目标错位。",
    run(x) {
      const sizes = [512,4096,0,2048,8192].slice(0,x);
      const results = sizes.map(n=>n<=0?"未知":n>2048?"超限":"通过");
      return [sizes, results];
    }
  },
  // 面试 · 工具价值
  '12-13': {
    label: "每周维护时间（小时）", range: [0.0, 2.0, 0.5, 1.0, 0.25],
    explain: ["每周减少 2 小时人工检查，扣除持续维护时间得到净节约。", "开发投入 20 小时，按完整周数向上取整。"],
    troubleshoot: "工时只是一个维度。另取一批已知问题资产，统计漏报与误报，避免把人工复核成本遗漏。",
    run(x) {
      const gain = 2-x;
      const weeks = gain>0?Math.ceil(20/gain):"无法回本";
      return [gain, weeks];
    }
  },
  // 帧率与帧时
  '13-01': {
    label: "新帧率（FPS）", range: [30.0, 150.0, 60.0, 90.0, 5.0],
    explain: ["基线为 30 FPS，把一秒的毫秒数均分到各帧。", "从旧帧时扣除新帧时。帧率增加同样的数值，节约的时间并不相等。"],
    troubleshoot: "先计算逐帧时间再汇总。不要把瞬时 FPS 的算术平均当成总帧数除以总秒数。",
    run(x) {
      const before = 1000/30;
      const saved = before-1000/x;
      return [before, saved];
    }
  },
  // CPU 与 GPU 瓶颈
  '13-02': {
    label: "GPU 帧时（毫秒）", range: [2.0, 24.0, 15.0, 5.0, 1],
    explain: ["假定 CPU 帧时 8 毫秒，两级理想流水的稳态间隔由较慢级决定。", "换算成吞吐率。降低 GPU 成本直到 CPU 成为上限。"],
    troubleshoot: "单帧端到端延迟与稳态间隔不同。若有等待、垂直同步或队列阻塞，应看实际时间线。",
    run(x) {
      const overlap = Math.max(8,x);
      const fps = 1000/overlap;
      return [overlap, fps];
    }
  },
  // Draw Call 与状态切换
  '13-03': {
    label: "每批最多实例数", range: [10.0, 250.0, 100.0, 200.0, 10.0],
    explain: ["一千棵树共享几何与材质，按实例缓冲容量分批，忽略视锥剔除。", "与每棵树单独一次绘制对比，得到理论减少的提交数。"],
    troubleshoot: "批数变少也可能造成剔除变粗、无效顶点变多。一起核对 CPU 提交与 GPU 几何时间。",
    run(x) {
      const batches = Math.ceil(1000/x);
      const reduction = 1000-batches;
      return [batches, reduction];
    }
  },
  // 显存与带宽
  '13-04': {
    label: "每像素字节数", range: [1.0, 16.0, 4.0, 8.0, 1],
    explain: ["全屏附件像素数乘格式大小，得到单张图像有效字节。", "每帧读一次写一次，在每秒 60 帧时换成十进制 GB/s。"],
    troubleshoot: "GB/s 表示带宽，MiB 表示容量。实际流量还要考虑缓存、压缩和附件驻留。",
    run(x) {
      const bytes = 1920*1080*x;
      const rate = bytes*2*60/1e9;
      return [bytes, rate];
    }
  },
  // 透明过绘
  '13-05': {
    label: "全屏透明层数", range: [1.0, 12.0, 4.0, 8.0, 1],
    explain: ["假设每层覆盖全部 720p 画面，且都通过深度测试。", "每个片元有三次纹理采样，计算逻辑采样调用量。"],
    troubleshoot: "一次采样不等于一次物理显存访问。用相同粒子数缩小覆盖面积，观察帧时有没有变化。",
    run(x) {
      const covered = x*1280*720;
      const samples = covered*3;
      return [covered, samples];
    }
  },
  // SIMT 与分歧
  '13-06': {
    label: "走路径 A 的通道数", range: [0.0, 32.0, 16.0, 32.0, 1],
    explain: ["以 32 通道执行组示意。路径 A 有八条指令，路径 B 有四条，只有非空路径才发出。", "把有效通道工作量除以理想总通道容量，得到简化利用率。"],
    troubleshoot: "实际 GPU 可能用不同执行组宽度、谓词或重新调度。不能把这个比率直接换成帧时。",
    run(x) {
      const issued = (x>0?8:0)+(x<32?4:0);
      const utilization = (8*x+4*(32-x))/(32*issued);
      return [issued, utilization];
    }
  },
  // 缓存与访存
  '13-07': {
    label: "相邻线程地址间隔（字节）", range: [4.0, 64.0, 4.0, 32.0, 4.0],
    explain: ["32 个线程各读一个对齐的 4 字节量，假定内存按 32 字节区段统计。", "合并落在同一区段的请求，观察跨度增大后涉及多少不同区段。"],
    troubleshoot: "非对齐首地址可能多跨一个区段。此例不模拟完整缓存和实际事务调度。",
    run(x) {
      const segments = Array.from({length:32},(_,i)=>Math.floor(i*x/32));
      const count = new Set(segments).size;
      return [segments, count];
    }
  },
  // 分辨率缩放
  '13-08': {
    label: "渲染比例（%）", range: [25.0, 100.0, 75.0, 50.0, 5.0],
    explain: ["宽高同时变化，像素数按平方比例变化。", "假设 5 毫秒固定开销，12 毫秒随像素线性变化，估算新帧时。"],
    troubleshoot: "若实测曲线接近水平，检查 CPU 提交、顶点或固定计算开销。此估算未包括升频处理。",
    run(x) {
      const ratio = (x/100)**2;
      const frame = 5+12*ratio;
      return [ratio, frame];
    }
  },
  // 尾部帧时
  '13-09': {
    label: "慢帧个数（总计 100 帧）", range: [0.0, 10.0, 2.0, 1.0, 1],
    explain: ["示例已从快到慢排序。正常帧 10 毫秒，卡顿帧 50 毫秒。", "使用最近秩法，取第 99 个样本。JS 下标从零开始。"],
    troubleshoot: "只有一帧很慢时 P99 仍可能很好。结合最大值与时间轴，并说明统计样本数量。",
    run(x) {
      const times = Array(100-x).fill(10).concat(Array(x).fill(50));
      const p99 = times[Math.ceil(.99*times.length)-1];
      return [times, p99];
    }
  },
  // RenderDoc 抓帧
  '13-10': {
    label: "异常发生的事件编号", range: [1.0, 6.0, 4.0, 2.0, 1],
    explain: ["模拟在某一遍首次写坏目标，后续处理都携带同一错误。", "数组从零计数。这里第一个异常下标恰好等于最后一个正常事件的序号，零表示更早就需检查。"],
    troubleshoot: "从异常事件往前看输入资源，再核对输出。若输入已坏，应追踪它上一次被写入的事件。",
    run(x) {
      const trace = Array.from({length:6},(_,i)=>i+1>=x?"异常":"正常");
      const lastGood = trace.indexOf("异常");
      return [trace, lastGood];
    }
  },
  // PIX 与 Nsight
  '13-11': {
    label: "两队列重叠时间（毫秒）", range: [0.0, 4.0, 2.0, 4.0, 1],
    explain: ["图形队列忙 8 毫秒，计算队列忙 4 毫秒，先相加得到名义工作时长。", "假设并集内没有空洞，两段重叠时间只应计入一次。"],
    troubleshoot: "抓到空洞时还要检查 CPU 提交延迟和围栏等待。把所有队列上的事件直接相加会重复计时。",
    run(x) {
      const sum = 8+4;
      const wall = sum-x;
      return [sum, wall];
    }
  },
  // 对照实验
  '13-12': {
    label: "测试版中位帧时（毫秒）", range: [8.0, 24.0, 12.0, 18.0, 1],
    explain: ["基线中位帧时为 16 毫秒。差额大于零表示本轮节约时间。", "以同一基线为分母换算相对降幅，负值表示退步。"],
    troubleshoot: "中位帧时改善时也要核对 P99 和画面误差。切换版本交替测量，减少温度与预热偏差。",
    run(x) {
      const delta = 16-x;
      const percent = 100*delta/16;
      return [delta, percent];
    }
  },
  // 面试 · 优化收益
  '13-13': {
    label: "可优化部分占比（%）", range: [0.0, 100.0, 40.0, 80.0, 5.0],
    explain: ["把原始时间归一为 1，保留其余部分，目标部分缩短到四分之一。", "旧时间除以新时间给出整体加速倍数。"],
    troubleshoot: "只有 100% 的时间都可加速时，整体才会达到四倍。先测关键路径中的真实占比。",
    run(x) {
      const remaining = 1-x/100+x/100/4;
      const speedup = 1/remaining;
      return [remaining, speedup];
    }
  },
  // 需求与样本
  '14-01': {
    label: "抽查的文件数量", range: [1.0, 4.0, 3.0, 4.0, 1],
    explain: ["示例只负责团队的 Art 目录，Vendor 由外部管理。", "分开处理扫描范围和命名约束，列出可由当前项目修复的条目。"],
    troubleshoot: "先对通过、失败和豁免三个样本运行。无视扫描边界的批量改名可能破坏第三方引用。",
    run(x) {
      const paths = ["Art/T_Stone","Vendor/Wall","Art/Rock","Art/Tree"].slice(0,x);
      const issues = paths.filter(p=>p.startsWith("Art/")&&!p.slice(4).startsWith("T_"));
      return [paths, issues];
    }
  },
  // 文件与路径
  '14-02': {
    label: "文件样例编号", range: [0.0, 3.0, 1.0, 2.0, 1],
    explain: ["对比普通文件、多段后缀、无后缀与隐藏文件。", "只去掉最后一个有效扩展名，模拟常见文件名主干提取规则。"],
    troubleshoot: "按第一个点拆分会把 Rock.v2 和 Rock.v3 都变成 Rock。执行重命名前先检查碰撞。",
    run(x) {
      const file = ["Rock.png","Rock.v2.tga","README",".config"][x];
      const stem = file.lastIndexOf(".")>0?file.slice(0,file.lastIndexOf(".")):file;
      return [file, stem];
    }
  },
  // 数据结构与规则表
  '14-03': {
    label: "纹理最大边长", range: [512.0, 4096.0, 3072.0, 2048.0, 512.0],
    explain: ["规则配置与输入资源分开。项目需要改变尺寸限制时只改规则。", "将规则名、检测值、阈值和结果同时写入示例记录。"],
    troubleshoot: "如果只记录失败布尔值，使用者不知道如何修复。正式报告还应记录资产路径和规则版本。",
    run(x) {
      const rule = {id:"SIZE",limit:2048};
      const report = [rule.id,x,rule.limit,x>rule.limit?"失败":"通过"];
      return [rule, report];
    }
  },
  // 输入校验
  '14-04': {
    label: "候选尺寸", range: [0.0, 32.0, 0.0, 16.0, 1],
    explain: ["正的二次幂只有一个 1 位，减一会把低位展开。与原数按位与得到零。", "先排除零。滑杆已经保证输入为小整数。"],
    troubleshoot: "JS 按位操作会转换到 32 位。面对大整数或小数要先验证类型与范围，不能照搬这个简化条件。",
    run(x) {
      const bits = x & (x-1);
      const valid = x>0 && bits===0?"满足规则":"拒绝";
      return [bits, valid];
    }
  },
  // 异常与日志
  '14-05': {
    label: "读取失败项数量", range: [0.0, 10.0, 2.0, 5.0, 1],
    explain: ["本批 10 件资源，读取失败的条目不进入规则检查。", "假定成功读取的前两件需要整改。输出依次为读取失败、规则失败、通过。"],
    troubleshoot: "三个数字相加必须回到 10。读取失败不能默认通过，也不能让后续正常资源全部漏检。",
    run(x) {
      const checked = 10-x;
      const totals = [x,Math.min(2,checked),Math.max(0,checked-2)];
      return [checked, totals];
    }
  },
  // 编辑器上下文
  '14-06': {
    label: "环境样例编号", range: [0.0, 2.0, 1.0, 0.0, 1],
    explain: ["示例工具只允许在对象模式处理活动网格。", "同时核对活动对象类型与模式，再决定是否启用按钮。"],
    troubleshoot: "批处理没有活动视图时优先用数据接口。不要为了让按钮可用而悄悄改变用户的编辑模式。",
    run(x) {
      const context = [["网格","对象模式"],["网格","编辑模式"],["无选择","对象模式"]][x];
      const ready = context[0]==="网格" && context[1]==="对象模式"?"可执行":"提示前置条件";
      return [context, ready];
    }
  },
  // 唯一标识与引用
  '14-07': {
    label: "重复节点数", range: [1.0, 5.0, 2.0, 4.0, 1],
    explain: ["每个车组下都有相同的子节点短名，但完整路径不同。", "计算以短名为键会覆盖掉多少个额外条目。"],
    troubleshoot: "完整路径在移动父级后也可能改变。跨多次编辑追踪时优先使用软件提供的稳定标识。",
    run(x) {
      const ids = Array.from({length:x},(_,i)=>"Car"+i+"/Wheel");
      const collisions = ids.length-new Set(ids.map(p=>p.split("/").at(-1))).size;
      return [ids, collisions];
    }
  },
  // 可重复运行
  '14-08': {
    label: "连续执行次数", range: [0.0, 5.0, 3.0, 0.0, 1],
    explain: ["模拟对同一资产重复执行前缀规则。", "只在缺少前缀时补一次，第二次及以后应保持原样。"],
    troubleshoot: "名称稳定只是第一步。还要检查第二次是否无意义地保存文件、改变时间戳或重复写入引用。",
    run(x) {
      const runs = Array(x).fill(0);
      const name = runs.reduce(n=>n.startsWith("T_")?n:"T_"+n,"Rock");
      return [runs, name];
    }
  },
  // 依赖和顺序
  '14-09': {
    label: "已就绪的前置资源数", range: [0.0, 3.0, 2.0, 3.0, 1],
    explain: ["该材质在示例项目中明确依赖三张贴图。假设按此顺序完成导入。", "取出尚未到位的资源。列表为空时才允许进入材质构建阶段。"],
    troubleshoot: "若多个任务互相等待，打印未满足依赖组成的环。无限重试不能解决循环依赖。",
    run(x) {
      const requirements = ["底色","法线","粗糙度"];
      const pending = requirements.slice(x);
      return [requirements, pending];
    }
  },
  // Blender 检查器
  '14-10': {
    label: "对象数量", range: [1.0, 5.0, 3.0, 5.0, 1],
    explain: ["把对象替换成它们引用的网格数据块标识。相同标识表示共享同一份数据。", "去重后得到唯一资源数。对象数则用于估计实例和变换开销。"],
    troubleshoot: "实际工具不能按显示名盲目去重。比较数据块对象或稳定 ID，区分共享网格和同名副本。",
    run(x) {
      const meshIds = ["树","树","石头","树","桶"].slice(0,x);
      const unique = new Set(meshIds).size;
      return [meshIds, unique];
    }
  },
  // 虚幻编辑器脚本
  '14-11': {
    label: "待处理静态网格数", range: [1.0, 5.0, 3.0, 5.0, 1],
    explain: ["每个布尔值标记是否已经具有项目要求的碰撞体。", "生成待处理索引清单。此处只有预览，不会修改任何资源。"],
    troubleshoot: "执行前重新读一次资产状态，避免预览后其他人已经修过。运行完重新扫描，待处理列表应缩小。",
    run(x) {
      const assets = [true,false,true,false,false].slice(0,x);
      const plan = assets.flatMap((ok,i)=>ok?[]:[i]);
      return [assets, plan];
    }
  },
  // 自动化测试
  '14-12': {
    label: "测试阈值", range: [2046.0, 2050.0, 2048.0, 2047.0, 1],
    explain: ["选取边界下方、边界本身、上方和数据缺失四种固定样本。", "显式区分空值和合法的小尺寸。修改规则后看哪条测试首先改变。"],
    troubleshoot: "只测试尺寸等于上限的成功样本，无法发现比较方向颠倒。还要测试上限两侧和异常值。",
    run(x) {
      const samples = [2047,2048,2049,null];
      const actual = samples.map(n=>n===null?"数据错误":n<=x?"通过":"失败");
      return [samples, actual];
    }
  },
  // 面试 · 发布工具
  '14-13': {
    label: "可复现问题的版本数", range: [0.0, 3.0, 2.0, 3.0, 1],
    explain: ["假设按版本顺序逐个回放相同故障，前 x 个版本复现。", "只回答当前样本在候选版上的结果，不把它推广到所有用户。"],
    troubleshoot: "记录软件版本、样本标识和步骤。候选版通过后仍要在干净环境验证安装、卸载和回退。",
    run(x) {
      const versions = ["旧版","当前版","候选版"].slice(0,x);
      const candidate = versions.includes("候选版")?"仍有故障":"该样本未复现";
      return [versions, candidate];
    }
  },
  // 输入与监督信号
  '15-01': {
    label: "参考图错位（像素）", range: [0.0, 3.0, 1.0, 2.0, 1],
    explain: ["构造一条完全无噪声的阶跃边缘。", "把参考向右平移，计算平均绝对差。没有噪声也会产生训练误差。"],
    troubleshoot: "先叠加轮廓、检查相机和帧号，再增加网络容量。错位的数据可能让模型学会模糊边缘。",
    run(x) {
      const edge = [0,0,0,1,1,1];
      const loss = edge.reduce((s,c,i)=>s+Math.abs(c-(edge[i-x]??0)),0)/edge.length;
      return [edge, loss];
    }
  },
  // 张量与通道
  '15-02': {
    label: "通道编号（RGB）", range: [0.0, 2.0, 1.0, 2.0, 1],
    explain: ["NCHW 连续张量中，一个通道平面占据的元素数量。", "批索引为 0，访问第 2 行第 3 列。每跨一个通道要跳过整个平面。"],
    troubleshoot: "若同一图改成 NHWC，地址应为 (2×256+3)×3+x。直接 reshape 不会交换轴。",
    run(x) {
      const plane = 256*256;
      const offset = x*plane+2*256+3;
      return [plane, offset];
    }
  },
  // 训练与验证划分
  '15-03': {
    label: "每个场景取样帧数", range: [1.0, 20.0, 5.0, 10.0, 1],
    explain: ["三个独立场景各取相同帧数，临近帧通常高度相似。", "把整个山门场景留作验证集，得到独立镜头的帧数。"],
    troubleshoot: "若先随机打散再按帧划分，同一镜头可能同时出现在训练与验证中。要在裁块、增强之前按组划分。",
    run(x) {
      const sceneIds = ["岛","灯市","山门"].flatMap(s=>Array(x).fill(s));
      const validation = sceneIds.filter(s=>s==="山门").length;
      return [sceneIds, validation];
    }
  },
  // 损失函数
  '15-04': {
    label: "单个异常像素的误差", range: [0.0, 10.0, 4.0, 2.0, 1],
    explain: ["四个像素中三个预测正确，一个产生误差 x，计算平均绝对误差。", "平方后再平均，观察异常值增大时两个指标变化速度的差异。"],
    troubleshoot: "两个量的单位不同。比较损失时同时检查高光、边缘以及训练目标是否在同一颜色空间。",
    run(x) {
      const mae = x/4;
      const mse = x*x/4;
      return [mae, mse];
    }
  },
  // 反向传播
  '15-05': {
    label: "学习率", range: [0.0, 1.5, 0.1, 0.5, 0.1],
    explain: ["损失为 (w−3)²，对 w 求导后在初始值 1 处计算。", "沿负梯度方向更新一步。试 0.5、1 和 1.5，比较离目标 3 的距离。"],
    troubleshoot: "学习率 1 会在对称点间来回跳动，误差并未减小。这个结论只适用于本例二次函数。",
    run(x) {
      const gradient = 2*(1-3);
      const next = 1-x*gradient;
      return [gradient, next];
    }
  },
  // 引导去噪
  '15-06': {
    label: "跨边缘样本权重", range: [0.0, 1.0, 0.25, 0.5, 0.05],
    explain: ["中心像素值 0.1，邻居 0.9。邻居跨越几何边缘时应给较低权重。", "用权重总和归一化，避免仅因样本被拒绝就把画面整体压暗。"],
    troubleshoot: "这是引导滤波原理示意。真实网络若收到了错位法线，可能把边缘位置判断错。对比无引导输入。",
    run(x) {
      const sum = .1+.9*x;
      const estimate = sum/(1+x);
      return [sum, estimate];
    }
  },
  // 时序超分辨率
  '15-07': {
    label: "内部渲染比例（%）", range: [25.0, 100.0, 50.0, 75.0, 5.0],
    explain: ["以 1080p 输出为目标，内部宽和高都乘给定比例。", "输出像素数除以本帧输入像素数，表示重建所需的面积倍率。"],
    troubleshoot: "输入减至一半宽高后，要覆盖四倍像素。运动遮挡处历史无效，单张清晰截图不足以说明稳定性。",
    run(x) {
      const pixels = 1920*1080*(x/100)**2;
      const factor = 1920*1080/pixels;
      return [pixels, factor];
    }
  },
  // NeRF 辐射场
  '15-08': {
    label: "体密度 σ", range: [0.0, 5.0, 1.0, 2.0, 0.25],
    explain: ["沿射线取长度 0.5 的一段，按均匀体密度把消光转换为不透明度。", "前段透射率 0.8，当前样本颜色 0.6。三者相乘得到单个颜色通道的贡献。"],
    troubleshoot: "下一段的可见性要乘以 1−alpha。直接累加各段颜色会让被遮挡的远处也发亮。",
    run(x) {
      const alpha = 1-Math.exp(-x*.5);
      const contribution = .8*alpha*.6;
      return [alpha, contribution];
    }
  },
  // 3D Gaussian Splatting
  '15-09': {
    label: "前层高斯在像素处的覆盖权重", range: [0.0, 1.0, 0.6, 0.9, 0.05],
    explain: ["前层先吸收一部分可见性，剩余权重留给后层。", "前层颜色为 0.9，后层不透明度 0.5、颜色 0.2，背景为黑。按从前到后顺序合成。"],
    troubleshoot: "这里给定了投影后的像素权重，未计算三维协方差。交换前后顺序会改变颜色，需检查深度排序。",
    run(x) {
      const remaining = 1-x;
      const pixel = x*.9+remaining*.5*.2;
      return [remaining, pixel];
    }
  },
  // 图像指标
  '15-10': {
    label: "均方根误差 RMSE", range: [0.01, 0.2, 0.1, 0.05, 0.01],
    explain: ["先把 RMSE 还原成 MSE。假设颜色峰值已归一为 1。", "PSNR 等于峰值平方除以 MSE 再取常用对数的十倍，单位 dB。"],
    troubleshoot: "若误差恰为零，理想分数趋于正无穷。比较模型时保持裁剪范围、动态范围和颜色空间一致。",
    run(x) {
      const mse = x*x;
      const psnr = 10*Math.log10(1/mse);
      return [mse, psnr];
    }
  },
  // 消融实验
  '15-11': {
    label: "移除运动向量后的误差", range: [0.01, 0.1, 0.06, 0.03, 0.01],
    explain: ["示例基线在同一段边缘区域的 MAE 为 0.04。", "把消融版本与基线做相对比较。正值表示误差增加。"],
    troubleshoot: "只改运动输入这一项。若同时改了训练轮数、随机种子和数据集，就不能把差异单独归因于它。",
    run(x) {
      const baseline = .04;
      const change = (x-baseline)/baseline*100;
      return [baseline, change];
    }
  },
  // 部署与推理预算
  '15-12': {
    label: "网络前向耗时（毫秒）", range: [1.0, 18.0, 4.0, 12.0, 1],
    explain: ["准备输入用 1 ms，写回用 2 ms，先按不重叠的串行链路估计。", "从 60 FPS 的整帧预算扣除推理链路，剩余时间还需覆盖其他渲染工作。"],
    troubleshoot: "计时必须等待相关 GPU 工作实际完成。只测提交调用容易把排队时间遗漏。",
    run(x) {
      const serial = 1+x+2;
      const left = 1000/60-serial;
      return [serial, left];
    }
  },
  // 面试 · 方案对比
  '15-13': {
    label: "新视角渲染时间（毫秒）", range: [5.0, 60.0, 25.0, 40.0, 5.0],
    explain: ["把已经训练好的场景在固定输出尺寸下的单帧用时换算为理论吞吐率。", "这里仅按 30 FPS 对交互预览做初筛，尚未评价画质和训练开销。"],
    troubleshoot: "同一测试相机和分辨率下再比较留出视角质量、训练耗时与峰值显存。去噪器应采用另一组任务指标。",
    run(x) {
      const fps = 1000/x;
      const meets = fps>=30?"满足演示帧率":"未达到演示帧率";
      return [fps, meets];
    }
  },
  // 岗位拆解
  '16-01': {
    label: "目标方向编号", range: [0.0, 3.0, 1.0, 2.0, 1],
    explain: ["先明确这次作品面向的岗位。相同画面可以从多个角度说明。", "针对目标选择最能验证贡献的一类材料，作为展示开头。"],
    troubleshoot: "岗位名称不等于岗位要求。用目标职位的实际职责核对这张示例表，把不适用的证据替换掉。",
    run(x) {
      const roles = ["渲染开发","材质 TA","特效 TA","工具 TA"];
      const evidence = ["分遍耗时和着色源码","参数图和变体对照","分层演示和覆盖成本","异常样本和批处理报告"][x];
      return [roles, evidence];
    }
  },
  // 作品筛选
  '16-02': {
    label: "已准备好的对照材料数", range: [0.0, 4.0, 2.0, 4.0, 1],
    explain: ["只展示画面能说明效果变化，性能主张还需要测量条件与重复采集。", "四项齐全才进入比较，仍要检验画质是否等价。"],
    troubleshoot: "不要补造提速数字。缺基线时，把作品定位为实现演示，并给出下一次采集计划。",
    run(x) {
      const items = ["同机位基线","优化版画面","计时条件","重复测量"].slice(0,x);
      const claim = items.length===4?"可开始比较":"暂不下性能结论";
      return [items, claim];
    }
  },
  // 项目归属
  '16-03': {
    label: "贡献类型编号", range: [0.0, 3.0, 2.0, 1.0, 1],
    explain: ["先为一个展示对象标明来源，再决定可以描述哪部分贡献。", "给每种来源配一份可核对的记录。"],
    troubleshoot: "使用开源渲染器时，把移植、验证或改动的细节讲清楚。单纯运行原例不能当作独立设计整套引擎。",
    run(x) {
      const source = ["上游代码","个人修改","授权素材","团队模块"][x];
      const proof = ["仓库与版本","差异与测试","作者与使用范围","分工及接口"][x];
      return [source, proof];
    }
  },
  // 作品拆解页
  '16-04': {
    label: "已有展示图数量", range: [0.0, 4.0, 2.0, 3.0, 1],
    explain: ["以溶解材质为例，先给观众结果，再展示控制方式和实现代价。", "按顺序找出下一张最需要补的图。"],
    troubleshoot: "节点全景缩小后可能无法阅读。裁出阈值、边宽与裁切三个关键节点，附输入和输出数值。",
    run(x) {
      const sequence = ["最终画面","参数对照","关键实现","性能证据"];
      const next = sequence[x]??"检查图注和归属";
      return [sequence, next];
    }
  },
  // 技术表达
  '16-05': {
    label: "可用陈述时长（秒）", range: [30.0, 120.0, 60.0, 90.0, 10.0],
    explain: ["示例分配五分之一时间交代画面问题、平台和限制。", "剩余时间分给推理过程与证据复盘。输出依次为背景、实现、验证秒数。"],
    troubleshoot: "比例只用于排练。做一次计时口述，检查听众是否能复述你的个人决策与失败条件。",
    run(x) {
      const facts = x*.2;
      const plan = [facts,x*.5,x*.3];
      return [facts, plan];
    }
  },
  // 算法题与数据结构
  '16-06': {
    label: "读取的资源路径数", range: [1.0, 5.0, 4.0, 5.0, 1],
    explain: ["示例项目规定路径不区分大小写，先按顺序取输入。", "规范后去重，原数减唯一数得到额外的重复条目数。"],
    troubleshoot: "文件系统规则可能不同。先问清路径等价条件，再解释平均复杂度与额外空间。",
    run(x) {
      const files = ["A.png","b.png","a.PNG","c.png","B.png"].slice(0,x);
      const duplicates = x-new Set(files.map(f=>f.toLowerCase())).size;
      return [files, duplicates];
    }
  },
  // 数学白板题
  '16-07': {
    label: "入射方向的竖直分量", range: [-1.0, 0.0, -0.8, -0.5, 0.1],
    explain: ["取 N=(0,1)，入射方向 I=(0.6,x)，因此点积就是竖直分量。", "反射会保留切向分量并翻转法向分量。代入 I−2(I·N)N 验算。"],
    troubleshoot: "法线必须归一化。输入 I 此处允许非单位长度，反射仍保长。若 I 指向灯而非表面，先反转方向。",
    run(x) {
      const dot = x;
      const reflected = [.6,x-2*dot];
      return [dot, reflected];
    }
  },
  // 系统设计追问
  '16-08': {
    label: "遮蔽图的线性分辨率比例", range: [0.25, 1.0, 0.5, 0.75, 0.25],
    explain: ["屏幕空间遮蔽按较小尺寸计算，输入深度和法线来自场景。", "每像素取 16 个邻域位置，估计未优化的逻辑读取次数。"],
    troubleshoot: "忽略了上采样和深度边缘保护。回答时要指出会节约哪部分计算，以及可能出现哪类泄漏。",
    run(x) {
      const pixels = 1920*1080*x*x;
      const reads = pixels*16;
      return [pixels, reads];
    }
  },
  // 故障定位追问
  '16-09': {
    label: "首次异常的检查点", range: [0.0, 3.0, 1.0, 2.0, 1],
    explain: ["按流水线列出最早能观察到错误的位置。", "从最早异常点选择下一步能区分原因的实验。"],
    troubleshoot: "最终画面黑不代表纹理文件有错。保存最后正确与首次错误的两个缓冲，说明结论依据。",
    run(x) {
      const stage = ["纹理内容","UV 采样","材质光照","最终合成"][x];
      const next = ["核对导入与资源版本","显示 UV 和绑定单元","固定白光并输出法线","查看混合与显示变换"][x];
      return [stage, next];
    }
  },
  // 渲染开发模拟题
  '16-10': {
    label: "单块相交灯数", range: [0.0, 128.0, 80.0, 32.0, 8.0],
    explain: ["假设一块最多存 64 盏灯，把当前相交数与容量比较。", "估计若直接截断会忽略多少个候选光源。"],
    troubleshoot: "保底可对溢出块回退到全灯测试，或使用额外列表。两种方案都需测最坏帧时，并检查亮度连续性。",
    run(x) {
      const stored = Math.min(x,64);
      const overflow = x-stored;
      return [stored, overflow];
    }
  },
  // 材质与特效 TA 模拟题
  '16-11': {
    label: "低配特效保留的屏幕面积比例", range: [0.1, 1.0, 0.5, 0.8, 0.1],
    explain: ["先固定屏幕尺寸，估计一层烟雾实际着色面积。", "假设六层覆盖相同面积且均通过测试，估计总片元数量。"],
    troubleshoot: "降低分辨率会损失轮廓细节。用同镜头回放，保留最重要的主形和爆发节奏，再核对真机时间。",
    run(x) {
      const covered = 1280*720*x;
      const work = covered*6;
      return [covered, work];
    }
  },
  // 工具 TA 模拟题
  '16-12': {
    label: "每批试跑的资产数量", range: [5.0, 100.0, 25.0, 40.0, 5.0],
    explain: ["五百件资产分批处理，向上取整包含不足一批的末尾。", "算出最后一批的真实数量，作为核对执行清单的断言。"],
    troubleshoot: "分批不等于安全。保留旧新路径映射，在副本里验证引用、冲突和回退，再逐批应用。",
    run(x) {
      const groups = Math.ceil(500/x);
      const last = 500-(groups-1)*x;
      return [groups, last];
    }
  },
  // 面试 · 最终复盘
  '16-13': {
    label: "变更后的帧时（毫秒）", range: [10.0, 25.0, 19.0, 14.0, 1],
    explain: ["以 16 ms 为基线，正值说明变慢。示例数据用于排练，不能当成真实作品成绩。", "让结论随实际观测改变，给出下一步验证计划。"],
    troubleshoot: "单帧变快不能证明整体优化。回答中区分观察、假设与复测结果，保留没有收益的对照。",
    run(x) {
      const difference = x-16;
      const decision = difference>0?"定位退步并考虑回退":difference<0?"复核画质与波动":"尚无帧时收益";
      return [difference, decision];
    }
  },
};
