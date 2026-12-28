#include "Sequence.h"
#include <iostream>
#include <fcntl.h>
#include <io.h>
#include <sstream>
#include <cstdio>

// Python 每次请求一帧，立即消费二进制结果。原始的四路 2K 图像不落盘。
int main(int argc,char** argv) try {
    if(argc!=2 || _isatty(_fileno(stdout)) || _setmode(_fileno(stdout),_O_BINARY)==-1)
        throw std::runtime_error("Run tools/study.py");
    std::ios::sync_with_stdio(false);
    std::cout.rdbuf(std::clog.rdbuf());
    Device d(nullptr,2560,1440,false,std::stoi(argv[1]));
    Sequence seq(d,fs::current_path());
    int task,k;
    Settings s;
    auto send=[](const void* data,size_t bytes) {
        if(std::fwrite(data,1,bytes,stdout)!=bytes)throw std::runtime_error("Output pipe closed");
    };
    while(std::cin>>task>>k>>s.x>>s.aim>>s.z>>s.yaw>>s.pitch>>s.distance>>s.seconds>>s.day) {
        if(task<=1){
            seq.draw(s,2,k,0,k==0);
            if(task==0)continue;
            std::ostringstream capture(std::ios::binary|std::ios::out);
            seq.features(capture);
            auto bytes=capture.str();
            send(bytes.data(),bytes.size());
            seq.draw(s,0,k);
            auto pixels=d.readPixels();
            std::vector<UINT> sample;
            for(UINT y=0;y<d.height/7;y++)for(UINT x=0;x<d.width/7;x++)
                sample.push_back(pixels[(7*y+3)*d.width+7*x+3]);
            send(sample.data(),sample.size()*4);
        } else {
            for(int mode=0;mode<=3;mode++){
                if(task==2 && mode<2)continue;
                seq.draw(s,mode,k,0,k==0);
                if(task==2)continue;
                auto pixels=d.readPixels();
                send(pixels.data(),pixels.size()*4);
                if(task==4 && mode==3){
                    std::ostringstream capture(std::ios::binary|std::ios::out);
                    seq.features(capture);
                    auto bytes=capture.str();
                    send(bytes.data(),bytes.size());
                }
            }
        }
        if(std::fflush(stdout)!=0)throw std::runtime_error("Flush failed");
    }
    return 0;
} catch(const std::exception& e){std::cerr<<e.what()<<'\n';return 1;}
