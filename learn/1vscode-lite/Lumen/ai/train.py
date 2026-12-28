"""只从 trainA 与 trainB 拟合网络，冻结后在 valid 上测量。依赖 numpy 与 Pillow。"""
import os
os.environ['OPENBLAS_NUM_THREADS']='1'
os.environ['MKL_NUM_THREADS']='1'
from pathlib import Path
from time import perf_counter
import json
import numpy as np
from PIL import Image

ROOT=Path(__file__).resolve().parent
def read(tag):
    return np.asarray(Image.open(ROOT/(tag+'.png')).convert('RGB'),dtype=np.float32)/255
def quantize(x): return np.floor(np.clip(x,0,1)*255+.5).astype(np.uint8)
def gauss(a,scale=1):
    # [1,2,1]/4 两遍可分离卷积。边界延拓使用最近像素。
    h,w,c=a.shape
    p=np.pad(a,((scale,scale),(scale,scale),(0,0)),mode='edge')
    p=(p[:,:w]+2*p[:,scale:w+scale]+p[:,2*scale:])*.25
    return (p[:h]+2*p[scale:h+scale]+p[2*scale:])*.25

def features(x):
    small=gauss(x)
    mid=gauss(small)
    wide=gauss(mid,2)
    var=np.sqrt(np.maximum(0,gauss(gauss(x*x))-mid*mid))
    # 沿水平、竖直、两条对角线求均值，低方差方向优先。
    # 若线条横穿纹理，沿着它取平均可减轻近邻颜色向外扩散。
    h,w,c=x.shape
    p=np.pad(x,((2,2),(2,2),(0,0)),mode='edge')
    numerator=np.zeros_like(x)
    denom=np.zeros_like(x[:,:,:1])
    for sx,sy in ((1,0),(0,1),(1,1),(-1,1)):
        values=[p[2+i*sy:2+i*sy+h,2+i*sx:2+i*sx+w] for i in (-2,-1,0,1,2)]
        mean=sum(values)*.2
        power=sum(v*v for v in values)*.2
        weight=1/(.006+np.maximum(0,(power-mean*mean).sum(axis=2,keepdims=True)))
        numerator+=mean*weight*weight
        denom+=weight*weight
    guide=numerator/denom
    return np.concatenate([x,small,mid,wide,var,guide],axis=2)

def fit():
    rng=np.random.default_rng(74891)
    X=[]; Y=[]
    for tag in ('trainA','trainB'):
        f=features(read(tag+'1'))
        X.append(f.reshape(-1,f.shape[-1]))
        Y.append((read(tag+'64')-f[:,:,6:9]).reshape(-1,3))
    X=np.vstack(X); Y=np.vstack(Y)
    mean=X.mean(0,dtype=np.float64).astype('f')
    std=X.std(0,dtype=np.float64).astype('f').clip(.03)
    X=(X-mean)/std
    # 隐藏层 24 个神经元。网络只需拟合 5×5 高斯结果与目标的差值。
    A=rng.normal(0,.22,(18,24)).astype('f');b=np.zeros(24,'f')
    B=rng.normal(0,.012,(24,3)).astype('f');c=np.zeros(3,'f')
    params=[A,b,B,c];m=[np.zeros_like(x) for x in params];v=[np.zeros_like(x) for x in params]
    batches=1024; t=0
    history=[]
    for epoch in range(22):
        order=rng.permutation(len(X))
        loss=[]
        for start in range(0,len(X),batches):
            t+=1;id=order[start:start+batches];x=X[id];y=Y[id]
            h=np.maximum(x@A+b,0)
            diff=h@B+c-y
            loss.append(float(np.mean(diff*diff)))
            d=diff*(2/(3*len(x)))
            dh=(d@B.T)*(h>0)
            grads=[x.T@dh,dh.sum(0),h.T@d,d.sum(0)]
            lr=.0035*(1-epoch/24)
            for p,grad,mt,vt in zip(params,grads,m,v):
                mt*=.9;mt+=.1*grad
                vt*=.999;vt+=.001*grad*grad
                p-=lr*(mt/(1-.9**t))/(np.sqrt(vt/(1-.999**t))+1e-8)
        history.append(float(np.mean(loss)))
        print('epoch',epoch+1,'MSE',history[-1],flush=True)
    # 把输入标准化折入第一层的参数，浏览器无需再次计算均值和方差。
    params={'A':(A/std[:,None]).T,'b':b-(mean/std)@A,'B':B,'c':c}
    serial={k:v.tolist() for k,v in params.items()}
    text=json.dumps(serial,separators=(',',':'))
    (ROOT/'weights.json').write_text(text,encoding='utf8')
    (ROOT/'train-log.json').write_text(json.dumps({'epochs':22,'examples':len(X),'seed':74891,'train_MSE':history},indent=2))
    template=ROOT/'infer.template.js'
    if template.exists():(ROOT/'infer.js').write_text(template.read_text(encoding='utf8').replace('/*@W*/null',text),encoding='utf8')
    return params

def _band(x,weights):
    f=features(x)
    h=np.maximum(f@weights['A'].T+weights['b'],0)
    return f[:,:,6:9]+h@weights['B']+weights['c']


def predict(x,weights):
    # 最远的采样偏移为 1+1+2。保留上下各 4 行，避免分块处出现接缝。
    result=np.empty_like(x)
    for y in range(0,len(x),128):
        end=min(len(x),y+128)
        lo=max(0,y-4)
        tile=_band(x[lo:end+4],weights)
        result[y:end]=tile[y-lo:end-lo]
    return result

def median_time(f):
    f()
    elapsed=[]
    for _ in range(7):
        a=perf_counter();f();elapsed.append((perf_counter()-a)*1000)
    return {'median':round(float(np.median(elapsed)),3),'samples':[round(v,3) for v in elapsed]}
def evaluate(weights):
    x=read('valid1')
    target=quantize(read('valid64'))
    imgs={'input':quantize(x),'baseline':quantize(gauss(gauss(x))),'model':quantize(predict(x,weights)),'target':target}
    for tag,img in imgs.items():Image.fromarray(img).save(ROOT/(tag+'.png'))
    def score(im):
        mse=np.mean((im.astype(float)-target)**2)
        return round(float(10*np.log10(255*255/mse)),4)
    scores={k:score(a) for k,a in imgs.items() if k!='target'}
    timings={'baseline':median_time(lambda:quantize(gauss(gauss(x)))),'model':median_time(lambda:quantize(predict(x,weights)))}
    metrics={'width':x.shape[1],'height':x.shape[0],'train_views':['trainA','trainB'],'validation_view':'valid','input_spp':1,'target_spp':64,'baseline_filter':'5x5 Gaussian [1,4,6,4,1]/16','architecture':[18,24,3],'parameters':sum(v.size for v in weights.values()),'psnr_db':scores,'timing_ms_numpy':timings}
    print(json.dumps(metrics,indent=2))
    (ROOT/'metrics.json').write_text(json.dumps(metrics,indent=2))
if __name__=='__main__':
    evaluate(fit())

