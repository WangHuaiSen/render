#include "Renderer.h"
void benchmark(Device&, Renderer&, const fs::path&);
#include <algorithm>
#include <chrono>
#include <iostream>
#include <string>

struct Options {
    Settings scene;
    UINT width = 1280, height = 720;
    fs::path image;
    bool warp = false, selfTest = false, bench = false;
};

Options parse(int argc, wchar_t** argv) {
    Options o;
    for (int i = 1; i < argc; ++i) {
        std::wstring arg(argv[i]);
        auto number = [&]() {
            if (++i >= argc) throw std::runtime_error("Expected number");
            float n = std::stof(argv[i]);
            if (!std::isfinite(n) || std::abs(n) > 1000000)
                throw std::runtime_error("Number out of range");
            return n;
        };
        if (arg == L"--stage") o.scene.stage = UINT(int(number()));
        else if (arg == L"--time") o.scene.seconds = number();
        else if (arg == L"--width") o.width = UINT(int(number()));
        else if (arg == L"--height") o.height = UINT(int(number()));
        else if (arg == L"--yaw") o.scene.yaw = number();
        else if (arg == L"--exposure") o.scene.exposure = number();
        else if (arg == L"--bias") o.scene.shadowBias = number();
        else if (arg == L"--no-depth") o.scene.depth = false;
        else if (arg == L"--bench") o.bench = true;
        else if (arg == L"--warp") o.warp = true;
        else if (arg == L"--self-test") o.selfTest = true;
        else if (arg == L"--out" && i+1 < argc) o.image = argv[++i];
        else throw std::runtime_error("Unknown option or missing argument");
    }
    if (!o.width || !o.height || o.width > 8192 || o.height > 8192 ||
        o.scene.stage < 1 || o.scene.stage > 7 || o.scene.exposure < 0)
        throw std::runtime_error("Use stage 1..7, dimensions 1..8192 and non-negative exposure");
    if (o.bench) {
        o.width = 2560;
        o.height = 1440;
        if (o.image.empty()) o.image = "benchmark.csv";
    }
    return o;
}

fs::path projectRoot() {
    wchar_t exe[32768]{};
    GetModuleFileNameW(nullptr,exe,32768);
    for (auto dir : {fs::path(exe).parent_path(), fs::current_path()}) {
        while (dir != dir.root_path()) {
            if (fs::exists(dir/"assets/island.bin") && fs::exists(dir/"shaders/Island.hlsl"))
                return dir;
            dir = dir.parent_path();
        }
    }
    throw std::runtime_error("Keep shaders and assets next to the bin or build directory");
}

LRESULT CALLBACK handleMessage(HWND window, UINT msg, WPARAM key, LPARAM flags) {
    auto s = reinterpret_cast<Settings*>(GetWindowLongPtrW(window,GWLP_USERDATA));
    if (msg == WM_DESTROY) {
        PostQuitMessage(0);
        return 0;
    }
    if (msg == WM_KEYDOWN && s && !(flags & (1<<30))) {
        if (key >= '1' && key <= '7') s->stage = UINT(key-'0');
        if (key == VK_SPACE) s->paused = !s->paused;
        if (key == 'D') s->depth = !s->depth;
        if (key == 'C') s->reuseShadow = !s->reuseShadow;
        if (key == VK_ESCAPE) DestroyWindow(window);
        return 0;
    }
    return DefWindowProcW(window,msg,key,flags);
}

HWND createWindow(Options& o) {
    SetProcessDPIAware();
    WNDCLASSW type{};
    type.hInstance = GetModuleHandleW(nullptr);
    type.lpszClassName = L"FirstLightWindow";
    type.lpfnWndProc = handleMessage;
    type.hCursor = LoadCursor(nullptr,IDC_ARROW);
    if (!RegisterClassW(&type)) throw std::runtime_error("Cannot register window");
    RECT rect{0,0,LONG(o.width),LONG(o.height)};
    AdjustWindowRect(&rect, WS_OVERLAPPEDWINDOW, FALSE);
    HWND window = CreateWindowW(type.lpszClassName,L"FirstLight", WS_OVERLAPPEDWINDOW,
        CW_USEDEFAULT,CW_USEDEFAULT,rect.right-rect.left,rect.bottom-rect.top,
        nullptr,nullptr,type.hInstance,nullptr);
    if (!window) throw std::runtime_error("Cannot create window");
    SetWindowLongPtrW(window,GWLP_USERDATA,reinterpret_cast<LONG_PTR>(&o.scene));
    return window;
}

void loop(HWND window, Device& d, Renderer& r, Settings& s) {
    ShowWindow(window,SW_SHOW);
    using Clock = std::chrono::steady_clock;
    auto last = Clock::now();
    std::wstring caption;
    for (;;) {
        MSG msg;
        while (PeekMessageW(&msg,nullptr,0,0,PM_REMOVE)) {
            if (msg.message == WM_QUIT) return;
            TranslateMessage(&msg);
            DispatchMessageW(&msg);
        }
        RECT area{};
        GetClientRect(window,&area);
        if (IsIconic(window) || !area.right || !area.bottom) {
            WaitMessage();
            last = Clock::now();
            continue;
        }
        d.resize(area.right,area.bottom);
        auto now = Clock::now();
        float dt = std::min(.1f,std::chrono::duration<float>(now-last).count());
        last = now;
        // 用经过的秒数控制运动。帧率变化时，叶片的转速也能保持一致。
        if (!s.paused) s.seconds += dt;
        if (GetForegroundWindow() == window) {
            if (GetAsyncKeyState(VK_LEFT) & 0x8000) s.yaw -= 38*dt;
            if (GetAsyncKeyState(VK_RIGHT) & 0x8000) s.yaw += 38*dt;
        }
        auto title = L"FirstLight   |   " + std::to_wstring(s.stage) +
            L" / 7     1–7 切换   ← → 环绕   空格暂停   D 深度 " +
            (s.depth ? L"开" : L"关") + L"   C 阴影缓存 " +
            (s.reuseShadow ? L"开" : L"关") + (s.paused ? L"   已暂停" : L"");
        if (title != caption) SetWindowTextW(window,(caption = title).c_str());
        r.render(s);
        d.present();
    }
}

int wmain(int argc, wchar_t** argv) {
    try {
        Options o = parse(argc,argv);
        HWND window = o.image.empty() ? createWindow(o) : nullptr;
        Device d(window,o.width,o.height,o.warp);
        Renderer renderer(d,projectRoot());
        if (o.bench) {
            benchmark(d,renderer,o.image);
        } else if (!o.image.empty()) {
            renderer.render(o.scene);
            d.saveBmp(o.image);
        } else if (o.selfTest) {
            for (UINT i = 1; i <= 14; ++i) {
                d.resize(800+16*i,450+9*i);
                o.scene.stage = (i-1)%7+1;
                o.scene.depth = i <= 7;
                renderer.render(o.scene);
                d.present();
            }
            DestroyWindow(window);
            std::cout << "14 resize and present cycles passed.\n";
        } else {
            loop(window,d,renderer,o.scene);
        }
    } catch (const std::exception& e) {
        std::cerr << e.what() << '\n';
        return 1;
    }
    return 0;
}

