#include "Sequence.h"
#include <algorithm>
#include <chrono>
#include <cmath>
#include <iostream>
#include <d3d11sdklayers.h>
#include <string>

void benchmark(Device&,Sequence&,const fs::path&);

fs::path rootFolder(){
    wchar_t file[32768]{};
    GetModuleFileNameW(nullptr,file,32768);
    for(auto path:{fs::path(file).parent_path(),fs::current_path()})
        while(path!=path.root_path()){
            if(fs::exists(path/"shaders/Temporal.hlsl") && fs::exists(path/"assets/island.bin"))return path;
            path=path.parent_path();
        }
    throw std::runtime_error("Keep bin, assets and shaders together");
}
struct Options {
    Settings s;
    int mode=3,debug=0,gpu=-1,width=2560,height=1440,frames=16,shot=0;
    bool test=false,bench=false,audit=false,reset=true;
    fs::path output;
    void pose(int index){
        shot=index;
        s.x=0;s.z=0;s.yaw=16;s.pitch=9;s.distance=17.7f;s.aim=2.56f;
        if(index==1){s.x=2.76f;s.z=4.13f;s.distance=3.64f;s.aim=1.59f;s.pitch=13;}
        if(index==2){s.z=.8f;s.yaw=-8;s.pitch=4;s.distance=9.85f;s.aim=4.33f;}
        reset=true;
    }
};
Options parse(int argc,wchar_t** argv) {
    Options o;
    o.pose(0);o.s.day=.6f;o.s.seconds=3;
    for(int i=1;i<argc;++i){
        std::wstring a=argv[i];
        auto next=[&]()->std::wstring{if(++i>=argc)throw std::runtime_error("Missing value");return argv[i];};
        auto number=[&](){
            auto val=next();size_t n=0;
            float x=std::stof(val,&n);
            if(n!=val.size() || !std::isfinite(x) || std::abs(x)>100000)throw std::runtime_error("Invalid number");
            return x;
        };
        auto integer=[&](int lo,int hi){
            float v=number();
            if(int(v)!=v||v<lo||v>hi)throw std::runtime_error("Integer option out of range");
            return int(v);
        };
        if(a==L"--mode")o.mode=integer(0,3);
        else if(a==L"--debug")o.debug=integer(0,4);
        else if(a==L"--gpu")o.gpu=integer(0,32);
        else if(a==L"--frames")o.frames=integer(1,500);
        else if(a==L"--shot")o.pose(integer(0,2));
        else if(a==L"--width")o.width=integer(16,8192);
        else if(a==L"--height")o.height=integer(16,8192);
        else if(a==L"--time")o.s.seconds=number();
        else if(a==L"--day")o.s.day=number();
        else if(a==L"--yaw")o.s.yaw=number();
        else if(a==L"--pitch")o.s.pitch=number();
        else if(a==L"--distance")o.s.distance=number();
        else if(a==L"--aim")o.s.aim=number();
        else if(a==L"--x")o.s.x=number();
        else if(a==L"--z")o.s.z=number();
        else if(a==L"--self-test")o.test=true;
        else if(a==L"--audit")o.audit=o.test=true;
        else if(a==L"--bench")o.bench=true;
        else if(a==L"--out")o.output=next();
        else throw std::runtime_error("Unknown option");
    }
    if(o.s.day<0||o.s.day>1||std::abs(o.s.pitch)>88||o.s.distance<=0||o.test&&o.bench)
        throw std::runtime_error("Incompatible options or invalid camera");
    if(o.debug&&o.mode<2)throw std::runtime_error("Debug views require temporal mode 2 or 3");
    if(o.bench){o.width=2560;o.height=1440;if(o.output.empty())o.output="timing.csv";}
    if(o.test){o.width=960;o.height=540;}
    if(!o.output.empty()&&fs::exists(o.output))throw std::runtime_error("Use a new output name");
    return o;
}
LRESULT CALLBACK events(HWND w,UINT msg,WPARAM key,LPARAM bits){
    if(msg==WM_DESTROY){PostQuitMessage(0);return 0;}
    auto o=reinterpret_cast<Options*>(GetWindowLongPtrW(w,GWLP_USERDATA));
    if(o&&msg==WM_KEYDOWN&&!(bits&(1<<30))){
        if(key>='0'&&key<='3'){o->mode=int(key-'0');o->debug=0;o->reset=true;}
        if(key=='V'||key=='D'||key=='X'||key=='W'){
            int v=key=='V'?1:key=='D'?2:key=='X'?3:4;
            if(o->mode<2)o->mode=3;
            o->debug=o->debug==v?0:v;
        }
        if(key=='M')o->pose((o->shot+1)%3);
        if(key=='R')o->reset=true;
        if(key=='N')o->s.day=o->s.day>.4f?.1f:.68f;
        if(key==VK_SPACE)o->s.paused=!o->s.paused;
        if(key==VK_ESCAPE)DestroyWindow(w);
        return 0;
    }
    return DefWindowProcW(w,msg,key,bits);
}
HWND createWindow(Options& o){
    SetProcessDPIAware();
    WNDCLASSW wc{};
    wc.lpfnWndProc=events;wc.hInstance=GetModuleHandleW(nullptr);
    wc.lpszClassName=L"FirstLightV";wc.hCursor=LoadCursor(nullptr,IDC_ARROW);
    if(!RegisterClassW(&wc))throw std::runtime_error("Window class failed");
    RECT r{0,0,o.width,o.height};
    AdjustWindowRect(&r,WS_OVERLAPPEDWINDOW,FALSE);
    auto w=CreateWindowW(wc.lpszClassName,L"FirstLight V",WS_OVERLAPPEDWINDOW,CW_USEDEFAULT,CW_USEDEFAULT,
                         r.right-r.left,r.bottom-r.top,nullptr,nullptr,wc.hInstance,nullptr);
    if(!w)throw std::runtime_error("Window failed");
    SetWindowLongPtrW(w,GWLP_USERDATA,reinterpret_cast<LONG_PTR>(&o));
    return w;
}
void run(HWND window,Device& d,Sequence& seq,Options& o){
    ShowWindow(window,SW_SHOW);
    using Clock=std::chrono::steady_clock;
    auto last=Clock::now();
    int k=0;
    while(true){
        MSG m;
        while(PeekMessageW(&m,nullptr,0,0,PM_REMOVE)){
            if(m.message==WM_QUIT)return;
            TranslateMessage(&m);DispatchMessageW(&m);
        }
        RECT r{};
        GetClientRect(window,&r);
        if(IsIconic(window)||!r.right||!r.bottom){WaitMessage();last=Clock::now();o.reset=true;continue;}
        d.resize(r.right,r.bottom);
        auto now=Clock::now();
        float dt=std::min(.1f,std::chrono::duration<float>(now-last).count());
        last=now;
        auto& s=o.s;
        if(!s.paused)s.seconds+=dt;
        if(GetForegroundWindow()==window){
            if(GetAsyncKeyState(VK_LEFT)&0x8000)s.yaw-=dt*25;
            if(GetAsyncKeyState(VK_RIGHT)&0x8000)s.yaw+=dt*25;
            if(GetAsyncKeyState(VK_UP)&0x8000)s.distance=std::max(1.f,s.distance-dt*5);
            if(GetAsyncKeyState(VK_DOWN)&0x8000)s.distance=std::min(48.f,s.distance+dt*5);
        }
        seq.draw(s,o.mode,k++,o.debug,o.reset);o.reset=false;
        const wchar_t* names[]={L"原生",L"双线性",L"传统时序",L"神经时序"};
        const wchar_t* views[]={L"成片",L"运动矢量",L"历史拒绝",L"拖影故障",L"历史权重"};
        std::wstring text=std::wstring(L"FirstLight V   ")+names[o.mode]+L" · "+views[o.debug]+L"   "+
         std::to_wstring(d.width)+L" × "+std::to_wstring(d.height)+L"    0–3 算法   V 运动   D 拒绝   X 故障   W 权重   M 镜头   R 清历史";
        if(s.paused)text+=L"    动画暂停";
        SetWindowTextW(window,text.c_str());
        d.present();
    }
}
void selfTest(Device& d,Sequence& seq,bool audit){
    auto require=[](bool ok){if(!ok)throw std::runtime_error("Sequence invariant failed");};
    ComPtr<ID3D11InfoQueue> q;
    if(audit)check(d.gpu.As(&q),"D3D debug layer");
    Settings s;s.day=.7f;
    for(int mode=0;mode<=3;mode++){
        seq.draw(s,mode,0,0,true);require(!seq.usedHistory());
        auto first=d.readPixels();
        require(first.size()==size_t(d.width)*d.height && first[0]!=first[first.size()/2]);
        for(int k=1;k<=4;k++){
            s.seconds+=.03f;
            seq.draw(s,mode,k);
            require(seq.usedHistory()==(mode>=2));
        }
        s.seconds=0;
        seq.draw(s,mode,0,0,true);
        require(first==d.readPixels());
    }
    seq.draw(s,2,10,0,true);seq.draw(s,3,10,0,true);
    for(int mode=2;mode<=3;mode++){seq.draw(s,mode,11);require(seq.usedHistory());}
    seq.draw(s,3,13);require(!seq.usedHistory());
    s.yaw+=45;seq.draw(s,3,14);require(!seq.usedHistory());
    for(int i=1;i<=4;i++){seq.draw(s,3,14+i,i);require(seq.usedHistory()==(i<3));}
    d.resize(937,531);seq.draw(s,3,19);require(!seq.usedHistory());
    require(d.readPixels().size()==937*531);
    std::cout<<"Four paths, deterministic reset, independent histories, skipped frame, cut, fault and resize passed.\n";
    if(q){
        UINT count=0;
        for(UINT64 j=0;j<q->GetNumStoredMessages();++j){
            SIZE_T size=0;q->GetMessage(j,nullptr,&size);
            std::vector<BYTE> temp(size);auto p=reinterpret_cast<D3D11_MESSAGE*>(temp.data());
            check(q->GetMessage(j,p,&size),"Debug message");
            if(p->Severity<=D3D11_MESSAGE_SEVERITY_WARNING){std::cout<<p->pDescription<<'\n';++count;}
        }
        std::cout<<"Warnings/errors: "<<count<<"\n";require(count==0);
    }
}
int wmain(int argc,wchar_t** argv) try{
    Options o=parse(argc,argv);
    HWND w=o.test||!o.output.empty()?nullptr:createWindow(o);
    Device d(w,o.width,o.height,false,o.gpu,o.audit);
    Sequence seq(d,rootFolder());
    if(w)run(w,d,seq,o);
    else if(o.test)selfTest(d,seq,o.audit);
    else if(o.bench)benchmark(d,seq,o.output);
    else {
        for(int k=0;k<o.frames;k++){
            seq.draw(o.s,o.mode,k,o.debug,k==0);
            o.s.seconds+=1.f/30;
        }
        d.saveBmp(o.output);
    }
    return 0;
}catch(const std::exception& e){std::cerr<<e.what()<<'\n';return 1;}
