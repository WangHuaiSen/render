'use strict';
// A single directory serves the workshop, course cross-links and atlas search.
const workIndex=[
 ['shader','Shader 编程',[
  ['orbit','云海行星','行星带 环形 GLSL 着色器 函数 球面 光照','05-01','dot'],
  ['uv','UV 棋盘格','纹理坐标 网格 重复 取整','05-04','uv'],
  ['normal','水纹法线','法线贴图 TBN normal map 波纹','10-02','normal'],
  ['toon','青瓷色阶','卡通渲染 toon 漫反射 高光','10-04','toon'],
  ['burn','熔金徽章','溶解 特效 烧边 dissolve 噪声','10-10','dissolve'],
  ['rim','菲涅尔护盾','Fresnel 边缘光 能量场','06-06','rough']
 ]],
 ['math','数学可视化',[
  ['dot','向量点乘','夹角 投影 dot product','02-02','dot'],
  ['matrix','矩阵与变换顺序','平移 旋转 缩放 齐次坐标','02-06','camera'],
  ['projection','透视投影','相机 视场角 焦距 透视除法','04-02','camera'],
  ['tbn','切线空间基底','TBN 法线贴图 切线 副切线 法线 向量','10-02','normal']
 ]],
 ['build','从零写渲染器',[
  ['buffer','写入帧缓冲','像素 数组 行跨度','01-02','pixels'],
  ['points','投影顶点','模型 相机 坐标变换','04-01','camera'],
  ['wire','连接三角形','线框 三角网格','04-03','raster'],
  ['fill','填充像素','重心坐标 覆盖 光栅化','02-10','raster'],
  ['depth','解决遮挡','深度缓冲 z-buffer 深度测试','04-04','depth'],
  ['uv','校正纹理','UV 贴图 插值 透视','04-06','uv'],
  ['light','计算明暗','法线 点乘 光照 Lambert','06-02','dot']
 ]],
 ['debug','故障诊断',[
  ['groove','浮雕凹凸反了','TBN 法线贴图 绿通道 方向','10-02','normal'],
  ['cast','平面也有斜光','解码 法线贴图','10-02','normal'],
  ['weave','棋盘贴图游动','透视 UV 插值','04-06','uv'],
  ['shadow','悬浮的球','光线追踪 投影 阴影检测','07-04','shadow'],
  ['edge','消失的亮边','溶解 烧边 特效','10-10','dissolve'],
  ['gamma','灰阶偏暗','gamma sRGB 线性工作流','03-09','color']
 ]],
 ['ta','TA 项目库',[
  ['toon','三色青瓷','技术美术 风格化 材质 色阶 卡通渲染','10-04','toon'],
  ['burn','鎏金消散','技术美术 徽章 溶解 特效','10-10','dissolve'],
  ['rim','脉冲护盾','技术美术 边缘光 能量场 菲涅尔','06-06','rough']
 ]]
];
const workList=workIndex.flatMap(([mode,category,entries])=>entries.map(([id,name,words,topic,lab],index)=>({
 mode,category,id,name,words,topic,lab,index,key:mode+'/'+id,href:'workshop.html#'+mode+'/'+id
})));
function workLinks(field,id,css=''){
 return workList.filter(item=>item[field]===id).map(item=>
  '<a class="'+css+'" href="'+item.href+'">'+item.category+' · '+item.name+' ↗</a>').join('');
}
