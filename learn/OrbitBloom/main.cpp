#include "Bench.h"
void compare(const Pixels& a, const Pixels& b, std::ostream& csv) {
    long long total = 0, squared = 0;
    int peak = 0, outside = 0;
    for(size_t i=0;i<a.size();i+=4) {
        int maxPixel = 0;
        for(int j=0;j<3;++j) {
            int error = std::abs(int(a[i+j])-int(b[i+j]));
            total += error;
            squared += error*error;
            maxPixel = std::max(error,maxPixel);
        }
        outside += maxPixel>12;
        peak = std::max(peak,maxPixel);
    }
    double n = double(a.size()/4*3);
    csv << total/n << "," << peak << "," << outside << "," << 10*std::log10(255.*255*n/squared) << "\n";
}

void quality(OrbitBench& app) {
    std::ofstream csv("quality.csv");
    csv << "pose,time_s,yaw,pad,rgb_mae_255,max_255,pixels_over12,psnr_db\n";
    for(int i : {0,20,40,60,79}) {
        Frame f = pose(i);
        if(i==40) {
            f.bloom = 0;
            app.draw(f);
            app.save("off.bmp");
            f.bloom = 1;
        }
        app.render(f,false);
        if(i==40) app.save("original.bmp");
        auto baseline = app.pixels();
        app.render(f,true);
        if(i==40) app.save("pyramid.bmp");
        csv << i << "," << f.time << "," << f.yaw << "," << f.pad << ",";
        compare(baseline,app.pixels(),csv);
    }
    if(!csv) throw std::runtime_error("quality.csv");
}

void measure(OrbitBench& app) {
    auto clock = app.query(D3D11_QUERY_TIMESTAMP_DISJOINT);
    Device::Marks stamps[2];
    for(auto& group:stamps)
        for(auto& q:group) q=app.query(D3D11_QUERY_TIMESTAMP);
    std::ofstream csv("gpu.csv");
    csv << "pose,time_s,first,orig_scene_ms,orig_bloom_ms,orig_final_ms,orig_frame_ms,"
        << "fast_scene_ms,fast_bloom_ms,fast_final_ms,fast_frame_ms\n";
    std::vector<double> times[2][4];
    int rejected=0;
    for(int i=-20; i<80;) {
        Frame f = pose(std::max(i,0));
        // 每对只改变泛光算法。轮换先后顺序以降低温度与频率漂移的影响。
        int first = (i+20)%2;
        app.ctx->Begin(clock.Get());
        for(int version : {first,1-first}) app.render(f,version!=0,&stamps[version]);
        app.ctx->End(clock.Get());
        app.ctx->Flush();
        auto info=app.read<D3D11_QUERY_DATA_TIMESTAMP_DISJOINT>(clock.Get());
        if(info.Disjoint || !info.Frequency) {
            if(++rejected>10) throw std::runtime_error("unstable clock");
            continue;
        }
        if(i>=0) {
            csv << i << "," << f.time << "," << (first?"fast":"orig");
            for(int k=0;k<2;++k) {
                UINT64 ticks[4];
                for(int j=0;j<4;++j) ticks[j]=app.read<UINT64>(stamps[k][j].Get());
                for(int j=0;j<4;++j) {
                    double ms = (ticks[j==3?3:j+1]-ticks[j==3?0:j])*1000.0/info.Frequency;
                    times[k][j].push_back(ms);
                    csv << "," << std::fixed << std::setprecision(8) << ms;
                }
            }
            csv << "\n";
        }
        ++i;
    }
    if(!csv) throw std::runtime_error("gpu.csv");
    auto median=[](std::vector<double> v) {
        std::sort(v.begin(),v.end());
        return (v[39]+v[40])*.5;
    };
    std::cout << "warmup_pairs=20 valid_pairs=80 rejected_pairs=" << rejected << "\n";
    for(int j : {1,3}) {
        auto left=median(times[0][j]),right=median(times[1][j]);
        std::cout << (j==1?"bloom":"frame") << " original_ms=" << left
                  << " pyramid_ms=" << right << " reduction_pct=" << 100*(1-right/left) << "\n";
    }
}

int main(int argc, char** argv) {
    try {
        Options o;
        o.gpuIndex = argc>1 ? std::stoi(argv[1]) : 1;
        o.frame = pose(40);
        OrbitBench app(o);
        quality(app);
        if(argc<3 || std::string(argv[2])!="images") measure(app);
        return 0;
    } catch(const std::exception& e) {
        std::cerr << e.what() << "\n";
        return 1;
    }
}



