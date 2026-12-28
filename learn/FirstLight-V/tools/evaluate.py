"""在整段保留镜头上分别推进两条历史链。基准是相同动画时刻的原生渲染结果。"""
from study import np,Path,root,poses,predict,shader,DeviceStream,W,H,argparse,json
import csv,zlib,struct

def png(path,rgb):
    def block(code,data):
        return struct.pack('>I',len(data))+code+data+struct.pack('>I',zlib.crc32(code+data))
    height,width,_=rgb.shape
    lines=b''.join(b'\0'+line[:,:3].tobytes() for line in rgb)
    path.write_bytes(b'\x89PNG\r\n\x1a\n'+block(b'IHDR',struct.pack('>2I5B',width,height,8,2,0,0,0))+
        block(b'IDAT',zlib.compress(lines,2))+block(b'IEND',b''))

def check(x,images,net):
    p=predict(x[:,:8],net)
    w=p[:,0:1]*x[:,11:12]
    rgb=x[:,8:11]*(1-w)+x[:,12:15]*w+x[:,16:19]*p[:,1:2]
    result=np.rint(rgb.clip(0,1)*255).astype('i')
    rows=[im[3:3+7*(H//7):7,3:3+7*(W//7):7,:3].reshape(-1,3) for im in images]
    diff=np.abs(result-rows[3])
    if diff.max()>1:raise ValueError('Shader export mismatch '+str(diff.max()))
    err=np.abs(np.array(rows[1:],dtype='i')-rows[0]).mean(2)
    gain=err[1]-err[2]
    examples=[]
    for mask in [(gain>0)&(x[:,11]==1),(gain<0)&(x[:,11]==1),(x[:,11]==0)&(x[:,1]>.12)]:
        ids=np.flatnonzero(mask)
        if not len(ids):continue
        j=ids[np.argsort(np.abs(gain[ids]))[int(len(ids)*.96)]]
        examples.append(dict(pos=[int(j%(W//7))*7+3,int(j//(W//7))*7+3],
          features=x[j,:8].tolist(),accepted=int(x[j,11]),now=x[j,8:11].tolist(),past=x[j,12:15].tolist(),
          high=x[j,16:19].tolist(),rgb=[a[j].tolist() for a in rows],params=p[j].tolist()))
    return dict(examples=examples,max=int(diff.max()),points=len(x),exact=int((diff.max(1)==0).sum()))

def evaluate(folder,exe,gpu):
    dest=folder/'measurements'
    dest.mkdir(exist_ok=True,parents=True)
    net=json.loads((folder/'model/temporal.json').read_text())
    if (folder/'shaders/TemporalWeights.hlsli').read_text()!=shader(net):raise ValueError('Network weights changed')
    records=[];proof={}
    with DeviceStream(folder,exe,gpu) as d:
        for case in poses():
            if case['fold']!='test':continue
            prev={}
            for k in range(20):
                audit=k==17
                d.ask(case,k,2 if k<8 else 4 if audit else 3)
                if k<8:continue
                images=[d.read(4*W*H).reshape(H,W,4) for _ in range(4)]
                if audit:
                    proof[case['scene']]=check(d.features(),images,net)
                    if case['scene'] in ('sails','dock'):
                        for j,im in enumerate(images):png(dest/f"{case['scene']}-{j}.png",im)
                ref=images[0].astype('i2')
                for m in (1,2,3):
                    # 四种着色输出 alpha 均为 255。差值求和后只除以三个颜色通道数。
                    if images[m][...,3].min()!=255 or images[0][...,3].min()!=255:raise ValueError('Not opaque')
                    error=images[m]-ref
                    mae=float(np.abs(error).sum()/(W*H*3))
                    # 与原生逐帧差分再相减。正常的相机运动也会产生帧差，不能当成错误。
                    shift=None if m not in prev else float(np.abs(error-prev[m]).sum()/(W*H*3))
                    records.append(dict(scene=case['scene'],frame=k,mode=m,mae=mae,change=shift))
                    prev[m]=error
            print(case['scene'],'checked',flush=True)
    def stats(scene):
        return [{key:float(np.mean([r[key] for r in records if r['mode']==m and
                   r[key]!=None and (scene=='all' or scene==r['scene'])])) for key in ['mae','change']} for m in (1,2,3)]
    info=dict(quality={s:stats(s) for s in ['all',*proof]},proof=proof)
    print(json.dumps(info['quality'],indent=1))
    (dest/'quality.json').write_text(json.dumps(info,indent=2),encoding='utf8')
    with (dest/'quality.csv').open('w',encoding='utf8',newline='') as file:
        writer=csv.DictWriter(file,fieldnames=list(records[0]))
        writer.writeheader();writer.writerows(records)
if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--gpu',type=int,default=0)
    p.add_argument('--exe',type=Path,default=root/'bin/DatasetV.exe')
    p.add_argument('--folder',type=Path,required=True)
    a=p.parse_args()
    evaluate(a.folder,a.exe,a.gpu)

