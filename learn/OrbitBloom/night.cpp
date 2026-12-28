#include "Bench.h"

#include <fcntl.h>
#include <io.h>

Frame camera(float t) {
    Frame f=pose(40);
    const float sweep=.5f-.5f*std::cos(3.14159265f*t/10.f);
    const float push=std::sin(3.14159265f*t/10.f);
    f.time=9.f+t;
    f.yaw=.17f-.50f*sweep;
    f.pad=.28f+.2f*sweep+.93f*push*push;
    return f;
}

int main(int argc,char** argv) {
    try {
        Options o;
        o.gpuIndex=argc>1?std::stoi(argv[1]):1;
        o.frame=camera(0);
        OrbitBench app(o);
        _setmode(_fileno(stdout),_O_BINARY);
        const int step=argc>2?std::stoi(argv[2]):1;
        if(step<=0) return 1;
        for(int i=0;i<300;i+=step) {
            app.render(camera(i/30.f),true);
            auto rgba=app.pixels();
            if(fwrite(rgba.data(),1,rgba.size(),stdout)!=rgba.size()) return 1;
        }
        return 0;
    } catch(const std::exception& e) {
        std::cerr << e.what() << "\n";
        return 1;
    }
}

