#include "Sequence.h"
#include <algorithm>
#include <array>
#include <chrono>
#include <fstream>
#include <iostream>
#include <iomanip>
#include <sstream>

namespace {
using Query=ComPtr<ID3D11Query>;
Query query(Device& d,D3D11_QUERY kind) {
    Query q;
    D3D11_QUERY_DESC desc{kind,0};
    check(d.gpu->CreateQuery(&desc,&q),"GPU timer");
    return q;
}
template<typename T>T read(Device& d,Query& q) {
    T x{};
    auto end=std::chrono::steady_clock::now()+std::chrono::seconds(60);
    for(;;){
        auto hr=d.ctx->GetData(q.Get(),&x,sizeof(x),0);
        if(hr==S_OK)return x;
        check(hr,"Read timestamp");
        if(std::chrono::steady_clock::now()>end)throw std::runtime_error("Timestamp timeout");
        Sleep(1);
    }
}
Settings shot(int id,int k){
    Settings s;
    s.day=.63f;s.seconds=6+k/30.f;
    s.yaw=8.f+k*.32f;s.pitch=10;
    if(id==1){s.aim=4.22f;s.z=.45f;s.distance=8.3f;s.pitch=5;s.yaw=4-.24f*k;}
    if(id==2){s.x=2.68f;s.z=4.15f;s.aim=1.47f;s.distance=3.75f;s.pitch=14;s.yaw=14+.34f*k;}
    return s;
}
struct Span{Query begin,end;int mode=0;};
}
void benchmark(Device& d,Sequence& seq,const fs::path& filename) {
    const char* scenes[]={"island","sails","dock"};
    if(d.width!=2560||d.height!=1440)throw std::runtime_error("Expected QHD output");
    std::ostringstream csv;
    csv<<"adapter,scene,frame,order,mode,yaw,seconds,width,height,ms\n"<<std::fixed<<std::setprecision(9);
    auto clock=query(d,D3D11_QUERY_TIMESTAMP_DISJOINT);
    std::array<std::array<Span,4>,48> batch;
    for(auto& group:batch)for(auto& f:group){
        f.begin=query(d,D3D11_QUERY_TIMESTAMP);f.end=query(d,D3D11_QUERY_TIMESTAMP);
    }
    for(int scene=0;scene<3;scene++){
        // 预热也按时间连续走，两条时序路径各自填充颜色与深度。
        for(int k=0;k<8;k++)for(int mode=0;mode<4;mode++)seq.draw(shot(scene,k),mode,k,0,k==0);
        std::array<int,4> order={0,1,2,3};
        d.ctx->Begin(clock.Get());
        for(int k=0;k<48;k++){
            Settings s=shot(scene,k+8);
            for(int j=0;j<4;j++){
                auto& span=batch[k][j];
                span.mode=order[j];
                d.ctx->End(span.begin.Get());
                seq.draw(s,span.mode,k+8);
                d.ctx->End(span.end.Get());
            }
            // 每 24 帧遍历一轮方案顺序，避免某个方案总在同一个位置。
            std::next_permutation(order.begin(),order.end());
        }
        d.ctx->End(clock.Get());
        auto info=read<D3D11_QUERY_DATA_TIMESTAMP_DISJOINT>(d,clock);
        if(info.Disjoint||!info.Frequency)throw std::runtime_error("Invalid clock, repeat whole round");
        for(int k=0;k<48;k++)for(int j=0;j<4;j++){
            auto& span=batch[k][j];
            auto a=read<UINT64>(d,span.begin),b=read<UINT64>(d,span.end);
            if(b<=a)throw std::runtime_error("Non-positive timing");
            auto s=shot(scene,k+8);
            csv<<std::quoted(d.adapterName)<<','<<scenes[scene]<<','<<k+8<<','<<j<<','<<span.mode<<','
               <<s.yaw<<','<<s.seconds<<",2560,1440,"<<(double(b-a)*1000/double(info.Frequency))<<"\n";
        }
    }
    std::ofstream out(filename);
    out<<csv.str();out.close();
    if(!out)throw std::runtime_error("Cannot write CSV");
    std::cout<<"144 four-way GPU timing groups saved\n";
}

