#include <algorithm>
#include <cmath>
#include <cstdio>

void resolve(float saved)
{
    const float expected = 10.0f;
    const float tol = std::max(0.02f, 0.011f * expected);
    const float dz = std::abs(saved - expected) / tol;
    const bool accept = dz < 1.0f;

    const float suggested = 0.8f;
    const float history = accept ? std::clamp(suggested, 0.0f, 0.92f) : 0.0f;
    const float gain = std::clamp(0.2f, -0.2f, 0.9f);

    // 即使丢弃旧颜色，当前帧的细节仍然保留。
    const float now = 100.0f, old = 120.0f, detail = 5.0f;
    const float mixed = now + history * (old - now);
    const float color = std::clamp(mixed + gain * detail, 0.0f, 255.0f);

    std::printf("saved=%.2f  dz=%.3f  accept=%d  history=%.2f  color=%.1f\n",
                saved, dz, accept, history, color);
}

int main()
{
    resolve(10.05f);
    resolve(10.12f);
}
