'use strict';
const stationSearch=(()=>{
 // Topic IDs also let the lab catalogue share the vocabulary of the atlas.
 const aliases={
  '01-02':'stride pitch 行距 像素缓冲',
  '02-02':'dot product 点积 点乘 光照余弦',
  '02-03':'cross product 向量积',
  '02-07':'逆转置矩阵 法向量 normal matrix',
  '02-08':'quaternion slerp',
  '02-10':'barycentric 重心插值',
  '03-09':'gamma 伽马 sRGB 颜色空间',
  '04-01':'MVP 视图矩阵 模型矩阵 camera',
  '04-02':'裁剪空间 NDC 透视投影',
  '04-03':'rasterization 光栅器',
  '04-04':'z-buffer 深度缓冲 depth test',
  '04-05':'抗锯齿 多重采样',
  '05-01':'vertex shader fragment pixel shader 顶点着色器 像素着色器 片元着色器',
  '05-04':'UV mipmap 双线性过滤 texture',
  '05-07':'有符号距离场 signed distance field',
  '05-08':'noise 噪声函数',
  '06-01':'点光源 光衰 辐照度',
  '06-02':'兰伯特 Lambertian diffuse',
  '06-04':'PBR 物理渲染 能量守恒',
  '06-05':'PBR metallic metalness 金属度',
  '06-06':'Fresnel 菲涅尔 fresnel effect',
  '06-07':'GGX 粗糙度 roughness NDF Cook-Torrance',
  '06-08':'GGX Smith 几何项',
  '06-09':'环境贴图 HDRI',
  '07-01':'光线追踪 光线跟踪 光追 ray tracing raytracing',
  '07-02':'光线追踪 ray sphere 求交',
  '07-04':'shadow ray 阴影检测',
  '07-05':'path tracing 路径追踪 路径跟踪',
  '07-06':'Monte Carlo MC',
  '07-07':'importance sampling',
  '07-08':'MIS 多重重要性',
  '07-10':'层次包围盒 加速结构',
  '08-03':'DX12 D3D12',
  '08-05':'deferred shading 延迟渲染 forward 前向渲染',
  '08-06':'shadow map CSM 级联阴影 软阴影',
  '08-07':'环境光遮蔽 环境遮蔽 屏幕空间反射 ambient occlusion',
  '08-10':'时序抗锯齿 temporal antialiasing',
  '08-11':'render graph 帧图',
  '08-12':'bloom 泛光 辉光 tone mapping',
  '09-03':'UE5 UE 虚幻引擎 Unreal Engine 材质编辑器',
  '09-09':'Unity 着色器图',
  '10-02':'法线贴图 法线纹理 法线映射 切线空间 TBN normal map normal mapping tangent space 法线解码',
  '10-04':'toon shading cel shading 二次元 卡通渲染',
  '10-05':'outline 轮廓线',
  '10-10':'dissolve 溶解材质',
  '11-01':'粒子系统 Niagara',
  '12-04':'法线贴图 法线烘焙 烘培 normal baking 高模低模',
  '12-05':'SP Substance 贴图绘制',
  '13-01':'fps 帧时间 frame time',
  '13-04':'显存预算 纹理预算 贴图预算',
  '13-09':'p99 卡顿 掉帧',
  '15-07':'TSR 超分 超采样'
 };
 const norm=s=>String(s).normalize('NFKC').toLowerCase().replace(/[\s_–—-]+/g,'');
 const tokens=q=>String(q).trim().split(/\s+/).map(norm).filter(Boolean);
 function score(q,title,tags,body){
  if(!q.length)return 1;
  const name=norm(title),keys=norm(tags),full=norm(body),all=q.join('');
  if(name===all)return 1000;
  if(name.includes(all))return 850;
  if(keys.includes(all))return 700;
  let sum=0;
  for(const term of q){
   if(name.includes(term))sum+=90;
   else if(keys.includes(term))sum+=65;
   else if(full.includes(term))sum+=10;
   else return 0;
  }
  return sum/q.length;
 }
 function rank(items,rate){
  return items.map(item=>[item,rate(item)]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]).map(x=>x[0]);
 }
 function topicScore(item,q){
  const lab=course.find(l=>l.id===lessonLinks[item.id]);
  const path=lab?.path.split('#Chapter')[1];
  const source=path&&labTopics[lab.id]?.includes(item.id)?'Chapter'+path:'';
  return score(q,item.title,[item.id,item.id.replace('-','.'),aliases[item.id]||'',source].join('|'),item.words);
 }
 function labScore(l,q){
  const related=labTopics[l.id]||[];
  return score(q,l.title,[l.id,...related.map(id=>aliases[id]||'')].join('|'),
   [String(course.indexOf(l)+1).padStart(2,'0'),l.goal,l.question,l.text,l.lang,l.track,groups[l.group][0],l.link,l.path,l.code].join(' '));
 }
 const labTopics={
  dot:['02-02','06-02'],camera:['04-01','04-02'],raster:['04-03','04-05'],depth:['04-04'],uv:['05-04'],
  rough:['06-07','06-08'],sample:['07-06','07-07'],shadow:['07-04','08-06'],color:['03-09'],toon:['10-04'],
  dissolve:['05-08','10-10'],particles:['11-01'],normal:['10-02','12-04'],instance:['09-03'],pixels:['01-02'],
  budget:['13-04'],lights:['08-05'],ao:['08-07'],history:['08-10'],bloom:['08-12']
 };
 function sources(q){
  const out=[];
  for(const [chapter,title,files] of sourceIndex){
   const group=norm(chapter+' '+title);
   const links=course.filter(l=>l.path.includes('#'+chapter+'/'));
   const tags=links.flatMap(l=>(labTopics[l.id]||[]).map(id=>norm(aliases[id]||'')));
   for(const file of files){
    const path=norm(chapter+'/'+file);
    const lesson=links.find(l=>l.path.includes('#'+chapter+'/'+file+'/'));
    if(!q.every(t=>group.includes(t)||path.includes(t)||(lesson&&tags.some(s=>s.includes(t)))))continue;
    const line=lesson?lesson.path.split('/').at(-1):'';
    const ref=[chapter,file,...(line?[line]:[])].map(encodeURIComponent).join('/');
    const weight=(lesson?5:0)+(q.includes(norm(chapter))?10:0)+(q.includes(norm(file))?10:0)+(q.includes(norm(title))?10:0);
    out.push({chapter,file,title,ref,line,weight});
   }
  }
  return out.sort((a,b)=>b.weight-a.weight);
 }
 return {tokens,rank,labScore,topicScore,sources,norm,aliases};
})();
