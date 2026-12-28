"""按轨迹生成样本，训练两项融合参数，再将权重导出为 HLSL。"""
from pathlib import Path
import os,subprocess,json,argparse,tempfile,shutil
os.environ['OPENBLAS_NUM_THREADS']='1'
os.environ['MKL_NUM_THREADS']='1'
import numpy as np
root=Path(__file__).resolve().parents[1]
W,H=2560,1440
N=(W//7)*(H//7)
# 中心 x,y,z，初始水平角，俯仰角，距离，每帧角度变化，起始时刻，天光
def poses():
    places=[(0,2.63,0,7,17.6),(0,4.16,.40,4,7.5),(2.62,1.47,4.17,13,3.66),(.1,1.65,1.22,18,5.27)]
    splits={'train':[-42,-17,5,37],'validation':[23],'test':[-7]}
    result=[]
    for fold,angles in splits.items():
        for j,a in enumerate(angles):
            for i,(x,y,z,p,d) in enumerate(places):
                k=len(result)
                v=[.20,-.32,.09,.43][(j+i)%4]
                if fold=='test':v=[.28,-.19,.34,-.4][i]
                pose=[x,y,z,a+i*2,p+(k%3)*2,d*(1+(k%5-2)*.032),v,round(1.8+k*.71,3),.52+(k%4)*.09]
                result.append(dict(id=k,fold=fold,scene=['island','sails','dock','gate'][i],pose=pose))
    assert len({tuple(c['pose'][:6]) for c in result})==len(result)
    return result

class DeviceStream:
    def __init__(self,folder,exe,gpu):
        self.child=subprocess.Popen([str(exe.resolve()),str(gpu)],cwd=folder,stdin=subprocess.PIPE,stdout=subprocess.PIPE)
    def __enter__(self):return self
    def __exit__(self,exc,*args):
        self.child.stdin.close();self.child.stdout.close()
        if self.child.wait() and exc is None:raise RuntimeError('DatasetV failed')
    def ask(self,case,k,task):
        x,y,z,a,p,d,v,t,s=case['pose']
        seq=[task,k,x,y,z,a+v*k,p+.04*k,d*(1-.001*k),t+k/30,s]
        self.child.stdin.write((' '.join(map(str,seq))+'\n').encode())
        self.child.stdin.flush()
    def read(self,n,dtype='u1'):
        buf=self.child.stdout.read(n*np.dtype(dtype).itemsize)
        if len(buf)!=n*np.dtype(dtype).itemsize:raise RuntimeError('Incomplete GPU frame')
        return np.frombuffer(buf,dtype)
    def features(self):
        layers=self.read(20*N,'<f4').reshape(5,N,4)
        return np.concatenate(layers,axis=1)

def samples(folder,exe,gpu,rng):
    allsets={'train':[],'validation':[]}
    with DeviceStream(folder,exe,gpu) as d:
        for case in poses():
            if case['fold']=='test':continue
            for k in range(16):
                d.ask(case,k,int(k>=8))
                if k<8:continue
                x=d.features()
                target=d.read(N*4).reshape(-1,4)[:,:3].astype('f')/255
                if not np.isfinite(x).all():raise ValueError('Invalid features')
                # 混合均匀样本和高反差样本，避免大量平坦天空盖住边缘的信号。
                detail=np.flatnonzero(x[:,1]>.045)
                keep=np.r_[rng.choice(N,2048,False),rng.choice(detail,2048,len(detail)<2048)]
                allsets[case['fold']].append(np.column_stack((x[keep],target[keep])))
    return [np.concatenate(v) for v in allsets.values()]

def parts(batch):
    now=batch[:,8:11]
    return batch[:,:8],now,(batch[:,12:15]-now)*batch[:,11:12],batch[:,16:19],batch[:,20:23]

def predict(x,net):
    h=np.maximum(0,x@np.array(net['W'],dtype='f').T+np.array(net['b'],dtype='f'))
    return (h@np.array(net['V'],dtype='f')+np.array(net['c'],dtype='f')).clip([0,-.2],[.92,.9])

def train(data,valid,rng,epochs):
    x,now,delta,detail,target=parts(data)
    test,base,prev,high,goal=parts(valid)
    # 用训练样本确定尺度。导出时把该步骤折进第一层权重。
    mu=x.mean(0,dtype='d').astype('f')
    std=x.std(0,dtype='d').astype('f').clip(.025,None)
    xx=(x-mu)/std
    params=[rng.normal(0,.3,(8,12)).astype('f'),np.full(12,.25,'f'),
            rng.normal(0,.03,(12,2)).astype('f'),np.array([.51,.16],'f')]
    w,b,v,c=params
    m=[np.zeros_like(a) for a in params];r=[a.copy() for a in m]
    log=[];step=0;best=None;score=float('inf')
    for epoch in range(epochs):
        order=rng.permutation(len(xx))
        lr=.0038*(.1+.9*(1-epoch/epochs)**1.5)
        for start in range(0,len(x),2048):
            k=order[start:start+2048]
            u=xx[k]
            h=np.maximum(0,u@w+b)
            raw=h@v+c
            weights=raw.clip(np.array([0,-.2],'f'),np.array([.92,.9],'f'))
            # 学习如何组合颜色。模型没有接触原生帧，只有损失函数用它打分。
            color=now[k]+weights[:,0:1]*delta[k]+weights[:,1:2]*detail[k]
            e=color-target[k]
            g=e/np.sqrt(e*e+.012**2)/e.size
            dp=np.stack([(g*delta[k]).sum(1),(g*detail[k]).sum(1)],1)
            dp=dp*(raw==weights)+.02*(raw-weights)/len(k)
            dh=(dp@v.T)*(h>0)
            grads=[u.T@dh,dh.sum(0),h.T@dp,dp.sum(0)]
            step+=1
            for i,(p,grad) in enumerate(zip(params,grads)):
                m[i]=.9*m[i]+.1*grad
                r[i]=.999*r[i]+.001*grad**2
                p-=lr*(m[i]/(1-.9**step))/(np.sqrt(r[i]/(1-.999**step))+1e-8)
        net=dict(W=(w.T/std).tolist(),b=(b-(mu/std)@w).tolist(),V=v.tolist(),c=c.tolist(),epoch=epoch+1)
        a=predict(test,net)
        mae=float(np.abs(np.clip(base+a[:,0:1]*prev+a[:,1:2]*high,0,1)-goal).mean()*255)
        log.append(mae)
        if mae<score:score=mae;best=net
        if epoch%5==0:print('epoch',epoch+1,'validation MAE',mae,flush=True)
    if best is None:raise RuntimeError('Training failed')
    return best,dict(train=len(x),validation=len(test),curve=log,selected=best['epoch'])

def shader(net,web=False):
    num=lambda n:format(n,'.10f')
    vector=lambda v:'float'+str(len(v))+'('+','.join(map(num,v))+')'
    lines=['// Generated by tools/study.py','float2 predict(float4 x,float4 y){','    float2 p='+vector(net['c'])+';']
    for w,b,v in zip(net['W'],net['b'],net['V']):
        lines.append(f'    p+=max(0.0,dot(x,{vector(w[:4])})+dot(y,{vector(w[4:])})+({num(b)}))*{vector(v)};')
    text='\n'.join(lines+['    return p;','}',''])
    return text.replace('float4','vec4').replace('float2','vec2') if web else text

def save(folder,net,log):
    dest=folder/'model'
    dest.mkdir(exist_ok=True)
    for name,item in [('temporal',net),('train',log),('shots',poses())]:
        (dest/(name+'.json')).write_text(json.dumps(item,indent=2),encoding='utf8')
    (folder/'shaders/TemporalWeights.hlsli').write_text(shader(net),encoding='utf8')
    (dest/'temporal.glsl').write_text(shader(net,True),encoding='utf8')

def fit(folder,exe,gpu,epochs):
    rng=np.random.default_rng(505)
    data,valid=samples(folder,exe,gpu,rng)
    net,log=train(data,valid,rng,epochs)
    save(folder,net,log)
    print('Train/validation',len(data),len(valid),'best epoch',log['selected'],flush=True)

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('--gpu',type=int,default=0)
    ap.add_argument('--exe',type=Path,default=root/'bin/DatasetV.exe')
    ap.add_argument('--out',type=Path,default=root/'build/runs')
    ap.add_argument('--epochs',type=int,default=36)
    ap.add_argument('--train-only',action='store_true')
    args=ap.parse_args()
    if args.epochs<1:ap.error('epochs must be positive')
    args.out.mkdir(exist_ok=True,parents=True)
    folder=Path(tempfile.mkdtemp(prefix='tsr-',dir=args.out.resolve()))
    shutil.copytree(root/'shaders',folder/'shaders')
    (folder/'assets').mkdir()
    shutil.copyfile(root/'assets/island.bin',folder/'assets/island.bin')
    print('Experiment',folder,flush=True)
    fit(folder,args.exe,args.gpu,args.epochs)
    if not args.train_only:
        from evaluate import evaluate
        evaluate(folder,args.exe,args.gpu)

