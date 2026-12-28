#include "Renderer.h"
#include <algorithm>
#include <array>
#include <chrono>
#include <cmath>
#include <fstream>
#include <iomanip>
#include <iostream>
#include <sstream>
#include <string>

namespace {
constexpr int pairs = 100, warmup = 20;
using Query = ComPtr<ID3D11Query>;

Query query(Device& d, D3D11_QUERY type) {
    D3D11_QUERY_DESC desc{type,0};
    Query q;
    check(d.gpu->CreateQuery(&desc,&q),"GPU query");
    return q;
}

template<class T>
T readResult(Device& d, const Query& q) {
    T result{};
    auto limit = std::chrono::steady_clock::now()+std::chrono::seconds(90);
    HRESULT status;
    while ((status=d.ctx->GetData(q.Get(),&result,sizeof(result),0))==S_FALSE) {
        if (std::chrono::steady_clock::now()>=limit) throw std::runtime_error("GPU query timeout");
        Sleep(1);
    }
    check(status,"Timestamp result");
    return result;
}

Settings setup(int index, bool packed) {
    Settings s;
    s.stage = 12;
    s.seconds = 6+index*.02f;
    s.yaw = 8+40.f*index/(pairs-1);
    s.packed = packed;
    s.bloom = true;
    s.fault = false;
    return s;
}

// 先向渲染图问一次真正执行的顺序。编译图的时候可能已经裁掉了某些阶段。
using Names = std::vector<std::string>;
Names discover(Renderer& r) {
    Names names;
    GpuMarks record = [&](const char* name, bool begin) {
        if (!begin) return;
        if (!name || !*name || std::string(name).find_first_of(",\"\r\n")!=std::string::npos ||
            std::find(names.begin(),names.end(),name)!=names.end())
            throw std::runtime_error("Invalid or repeated GPU marker name");
        names.emplace_back(name);
    };
    r.render(setup(0,false),&record);
    if (names.empty()) throw std::runtime_error("No GPU markers in graph");
    return names;
}

struct FrameQueries {
    Query start, stop;
    std::vector<std::array<Query,2>> events;

    void allocate(Device& d, size_t count) {
        auto next = [&]{ return query(d,D3D11_QUERY_TIMESTAMP); };
        start = next();
        stop = next();
        events.resize(count);
        for (auto& span : events) for (auto& time : span) time = next();
    }

    void capture(Device& d, Renderer& r, const Names& names, Settings settings) {
        size_t step = 0;
        GpuMarks mark = [&](const char* name, bool begin) {
            if (step/2>=names.size() || names[step/2]!=name || begin!=(step%2==0))
                throw std::runtime_error("GPU passes changed within paired test");
            d.ctx->End(events[step/2][step%2].Get());
            ++step;
        };
        d.ctx->End(start.Get());
        r.render(settings,&mark);
        d.ctx->End(stop.Get());
        if (step!=2*names.size()) throw std::runtime_error("Missing GPU timestamps");
    }

    double write(Device& d, std::ostream& out, double ms) const {
        auto first = readResult<UINT64>(d,start);
        auto last = readResult<UINT64>(d,stop);
        if (last<=first) throw std::runtime_error("Invalid frame timestamps");
        double frame = double(last-first)*ms;
        out << ',' << frame;
        auto previous = first;
        for (const auto& span : events) {
            auto a = readResult<UINT64>(d,span[0]);
            auto b = readResult<UINT64>(d,span[1]);
            if (a<previous || b<a || b>last) throw std::runtime_error("Non-monotonic GPU timestamps");
            out << ',' << double(b-a)*ms;
            previous = b;
        }
        out << '\n';
        return frame;
    }
};

void writeErrors(std::ofstream& out, const std::vector<UINT>& a, const std::vector<UINT>& b) {
    if (a.size()!=b.size() || a.empty()) throw std::runtime_error("Readback size mismatch");
    std::array<size_t,256> hist{};
    size_t changed = 0, over = 0;
    double sum = 0, sq = 0;
    int peak = 0;
    for (size_t i=0;i<a.size();++i) {
        int worst = 0;
        for (int shift : {0,8,16}) {
            int e = std::abs(int((a[i]>>shift)&255)-int((b[i]>>shift)&255));
            ++hist[e];
            sum += e;
            sq += e*e;
            worst = std::max(worst,e);
        }
        if (worst) ++changed;
        if (worst>8) ++over;
        peak = std::max(peak,worst);
    }
    double channels = 3*double(a.size());
    size_t count = 0, p95 = 0;
    while (p95<255 && (count+=hist[p95])<.95*channels) ++p95;
    out << ',' << changed << ',' << sum/channels << ',' << std::sqrt(sq/channels)
        << ',' << p95 << ',' << peak << ',' << over << '\n';
}

void quality(Device& d, Renderer& r, const fs::path& csv) {
    auto file = csv.parent_path()/(csv.stem().wstring()+L"-quality.csv");
    std::ofstream out(file);
    out << "scene,output,yaw_deg,width,height,pixels,changed_pixels,mae_u8,rmse_u8,"
           "p95_abs_u8,max_abs_u8,pixels_over8\n" << std::fixed << std::setprecision(6);
    // 四次远景加一次码头特写。法线和材质取各自的调试视图，最终颜色包含泛光。
    for (int i=0;i<5;++i) {
        Settings s = setup(0,false);
        s.yaw = 8+10.f*i;
        if (i==4) {
            s.x = 2.52f; s.aim = 1.525f; s.z = 4.14f;
            s.yaw = 15; s.pitch = 14; s.distance = 3.56f;
        }
        for (UINT view : {0u,2u,4u,6u}) {
            s.view = view;
            auto frame = [&](bool packed) {
                s.packed = packed;
                r.render(s);
                return d.readPixels();
            };
            auto a = frame(false);
            auto b = frame(true);
            const char* output = view==0 ? "rgb" : view==2 ? "normal" : view==4 ? "material" : "ao";
            out << (i==4 ? "dock" : "island") << ',' << output << ',' << s.yaw << ','
                << d.width << ',' << d.height << ',' << a.size();
            writeErrors(out,a,b);
        }
    }
    out.close();
    if (!out) throw std::runtime_error("Cannot write quality CSV");
}

double median(std::array<double,pairs> values) {
    std::sort(values.begin(),values.end());
    return .5*(values[pairs/2-1]+values[pairs/2]);
}
}

void benchmark(Device& d, Renderer& r, const fs::path& csv) {
    if (d.width!=2560 || d.height!=1440)
        throw std::invalid_argument("Paired GPU test requires 2560x1440");
    auto names = discover(r);
    std::vector<std::array<FrameQueries,2>> frames(pairs);
    for (auto& pair : frames) for (auto& f : pair) f.allocate(d,names.size());
    Query clock = query(d,D3D11_QUERY_TIMESTAMP_DISJOINT);
    for (int i=0;i<warmup;++i)
        for (int j=0;j<2;++j) r.render(setup(i,(i+j)%2!=0));

    // 每对只改 G-buffer 布局。交换先后顺序，避免第一种布局总在第二种之前运行。
    d.ctx->Begin(clock.Get());
    for (int i=0;i<pairs;++i) for (int j=0;j<2;++j) {
        int variant = (i+j)%2;
        frames[i][variant].capture(d,r,names,setup(i,variant!=0));
    }
    d.ctx->End(clock.Get());

    // 全部命令提交完才读时间戳。时钟不连续时拒绝整轮，避免选择性丢弃慢帧。
    auto info = readResult<D3D11_QUERY_DATA_TIMESTAMP_DISJOINT>(d,clock);
    if (info.Disjoint || !info.Frequency)
        throw std::runtime_error("GPU clock changed. Rerun the entire measurement.");
    const double ms = 1000.0/double(info.Frequency);
    std::ostringstream out;
    out << "pair,order,version,yaw_deg,time_s,width,height,adapter,frame_ms";
    for (const auto& name : names) out << ',' << name << "_ms";
    out << '\n' << std::fixed << std::setprecision(8);
    std::array<double,pairs> times[2]{};
    for (int i=0;i<pairs;++i) for (int j=0;j<2;++j) {
        int v = (i+j)%2;
        Settings s = setup(i,v!=0);
        out << i+1 << ',' << j+1 << ',' << (v ? "packed" : "baseline") << ','
            << s.yaw << ',' << s.seconds << ',' << d.width << ',' << d.height
            << ",\"" << d.adapterName << '"';
        times[v][i] = frames[i][v].write(d,out,ms);
    }
    std::ofstream file(csv);
    file << out.str();
    file.close();
    if (!file) throw std::runtime_error("Cannot write timing CSV");
    std::cout << "GPU frame median ms: " << median(times[0]) << " -> " << median(times[1])
              << " (baseline, packed)\n";
    quality(d,r,csv);
}
