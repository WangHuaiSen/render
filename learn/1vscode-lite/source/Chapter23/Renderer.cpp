#include "Renderer.h"
#include "Material.h"
#include "BVH.h"
#include <chrono>
#include <atomic>
#include <thread>
#include <stdexcept>
#include <algorithm>
#include <cmath>

Renderer::Renderer(const RenderJob& job) : mJob(job)
{
    mScene.reset(Scene::LoadSceneFromXML(job.scene.c_str(), job.width, job.height));
    if (!mScene || mScene->GetSceneObjects().empty())
        throw std::runtime_error("Cannot load scene or camera: " + job.scene);
    for (auto* obj : mScene->GetSceneObjects())
        if (!obj->GetMaterial() || obj->GetPrimitives().empty())
            throw std::runtime_error("Missing material or primitives in " + job.scene);
    const auto t0 = std::chrono::steady_clock::now();
    const auto* tree = mScene->BuildBVH(job.cached);
    buildMs = std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - t0).count();
    temporaryBytes = tree->temporaryBytes;
    primitives = tree->Size();
    mFrame.resize(size_t(job.width) * job.height);
}

// 每块只有一个写者。join 之后才允许主线程读取整帧。
void Renderer::Render()
{
    const int tile = mJob.tile, w = mJob.width, h = mJob.height;
    const int columns = (w + tile - 1) / tile;
    const int count = columns * ((h + tile - 1) / tile);
    std::atomic<int> next{0};
    auto work = [&] {
        for (;;)
        {
            const int id = next.fetch_add(1, std::memory_order_relaxed);
            if (id >= count) return;
            const int x0 = (id % columns) * tile, y0 = (id / columns) * tile;
            for (int y = y0; y < std::min(y0 + tile, h); ++y)
                for (int x = x0; x < std::min(x0 + tile, w); ++x)
                    mFrame[size_t(y) * w + x] = RenderPixel(x, y);
        }
    };

    std::vector<std::thread> workers;
    workers.reserve(mJob.threads - 1);
    try
    {
        for (unsigned i = 1; i < mJob.threads; ++i)
            workers.emplace_back(work);
    }
    catch (...)
    {
        next.store(count);
        for (auto& t : workers) t.join();
        throw;
    }
    work();
    for (auto& t : workers) t.join();
}

Color Renderer::RenderPixel(int x, int y)
{
    // 在像素内取多个样本，用平均颜色近似覆盖效果。
    PixelRng.seed(mJob.seed ^ static_cast<unsigned>(y * mJob.width + x));
    const int N = mJob.spp;
    Color resultColor(0, 0, 0);

    for (int i = 0; i < N; i++)
    {
        float px = x + Random01();
        float py = y + Random01();

        Color color = RenderSubPixel(px, py);
        for (int c = 0; c < 3; ++c)
            if (std::isfinite(color[c]) && color[c] > 0)
                resultColor[c] += color[c] / N;
    }

    return resultColor;
}

Color Renderer::RenderSubPixel(float x, float y)
{
    Ray ray = mScene->GetCamera().GetRay(x, y);
    Color color = GetRadiance(ray, 0, false);
    return color;
}

// 用下一次命中的光，估计当前表面的间接光。
Color Renderer::GetRadiance(const Ray& ray, int depth, bool bPrevIsSpecular)
{
    if (depth > mMaxDepth)
        return Color(0, 0, 0);

    // 深层路径随机终止，存活路径除以存活概率。
    static const float SurvivalProbability = 0.8f;
    float RewardFactor = 1.0f;
    if (depth >= mMinDepth)
    {
        float K = Random01();
        if (K > SurvivalProbability)
        {
            return Color(0, 0, 0);
        }
        RewardFactor = 1.0f / SurvivalProbability;
    }

    Intersection isect;
    SceneObject* pSceneObject = mScene->Intersect(ray, isect);
    if (pSceneObject == nullptr)
    {
        if (EnvironmentalLight* pEnvLight = mScene->GetEnvironmentalLight())
        {
            if (bPrevIsSpecular || depth == 0)
            {
                return pEnvLight->Sample(ray.d) * RewardFactor;
            }
        }

        return Color(0, 0, 0);
    }

    Material* pMaterial = pSceneObject->GetMaterial();
    Color Lo(0, 0, 0);

    Vector3f shadingNormal = isect.shadingNormal;
    // 把法线贴图中的方向从切线空间转到世界空间。
    if (pMaterial->GetNormalMap())
    {
        float bumpScale = pMaterial->GetBumpScale();
        Vector3f n = pMaterial->GetNormalMap()->Sample<Color>(isect.uv) * 2.0f - 1.0f;
        n = glm::mix(Vector3f(0, 0, 1), n, bumpScale);
        if (glm::dot(n, n) > 1e-10f)
        {
            const auto TBN = MakeCoordinateSystem(isect.normal, isect.tangent);
            shadingNormal = TBN * glm::normalize(n);
        }
    }

    Matrix3x3 localToWorld = MakeCoordinateSystem(isect.normal);
    Matrix3x3 worldToLocal = glm::transpose(localToWorld);

    Vector3f wo = worldToLocal * (-ray.d);

    // 只在直视或镜面反弹时计入自发光，避免重复采光。
    Color Le = pSceneObject->GetEmissive();
    if (bPrevIsSpecular || depth == 0)
    {
        Lo += Le;
    }

    if (!pMaterial->IsSpecular())
    {
        // 逐灯检查可见性，被遮挡的光不参与累加。
        for (Light* pLight : mScene->GetLights())
        {
            Vector3f sourcePos;
            float pdf = 0;
            Color L = pLight->GetRadiance(isect.position, isect.normal, sourcePos, pdf);

            if (!(pdf > 0.0f) || !IsGreaterThanZero(L))
                continue;

            Ray shadowRay;
            shadowRay.o = isect.position;
            const Vector3f delta = sourcePos - isect.position;
            const float distance = glm::length(delta);
            if (distance <= 2e-3f) continue;
            shadowRay.d = delta / distance;
            shadowRay.mint = 1e-3f;
            shadowRay.maxt = distance - 1e-3f;

            Intersection shadow_isect;
            if (mScene->Intersect(shadowRay, shadow_isect))
                continue;

            Vector3f wi = worldToLocal * shadowRay.d;
            float cosTheta = glm::dot(shadingNormal, shadowRay.d);
            Color brdf = pMaterial->BRDF(isect.uv, wo, wi);
            Lo += brdf * L * glm::max(cosTheta, 0.0f) / std::max(1e-5f, pdf);
        }
    }

    // 间接光改在着色法线定义的半球上采样。
    localToWorld = MakeCoordinateSystem(shadingNormal);
    worldToLocal = glm::transpose(localToWorld);
    wo = worldToLocal * (-ray.d);

    {
        float pdf = 0;
        Vector3f wi = pMaterial->SampleWi(isect.uv, wo, pdf);
        if (pdf > 0)
        {
            Ray r;
            r.d = localToWorld * wi;
            r.o = isect.position;
            r.mint = 1e-3f;
            // 用几何法线排除穿到表面另一侧的反射。
            if (glm::dot(isect.normal, -ray.d) * glm::dot(isect.normal, r.d) > 0)
            {
                Color brdf = pMaterial->BRDF(isect.uv, wo, wi);
                if (IsGreaterThanZero(brdf))
                {
                    Color Li = GetRadiance(r, depth + 1, pMaterial->IsSpecular());
                    Lo += brdf * Li * fabs(wi.z) / std::max(1e-5f, pdf);
                }
            }
        }
    }

    Vector3f wt;
    // 全反射时没有透射路径。
    if (pMaterial->SampleWt(wo, wt))
    {
        Color btdf = pMaterial->BTDF(wo, wt);
        Ray r;
        r.d = localToWorld * wt;
        r.o = isect.position;
        r.mint = 1e-3f;

        if (IsGreaterThanZero(btdf))
        {
            Color Li = GetRadiance(r, depth + 1, pMaterial->IsSpecular());
            Lo += btdf * Li * fabs(wt.z);
        }
    }

    return Lo * RewardFactor;
}
