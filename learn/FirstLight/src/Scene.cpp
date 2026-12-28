#include "Scene.h"
#include <fstream>
#include <vector>

Scene::Scene(Device& d, const fs::path& file) {
    std::ifstream stream(file, std::ios::binary | std::ios::ate);
    const std::streamoff bytes = stream.tellg();
    if (bytes <= 0 || bytes > UINT_MAX || bytes % (3*sizeof(Vertex)))
        throw std::runtime_error("Expected triangle list in assets/island.bin");
    count = UINT(bytes / sizeof(Vertex));
    std::vector<Vertex> data(count);
    stream.seekg(0);
    if (!stream.read(reinterpret_cast<char*>(data.data()),bytes))
        throw std::runtime_error("Incomplete island.bin");

    // 风车只改变旋转角度。顶点只传一次，之后每帧在 GPU 上转动。
    D3D11_BUFFER_DESC desc{};
    desc.Usage = D3D11_USAGE_IMMUTABLE;
    desc.BindFlags = D3D11_BIND_VERTEX_BUFFER;
    desc.ByteWidth = UINT(bytes);
    D3D11_SUBRESOURCE_DATA initial{data.data()};
    check(d.gpu->CreateBuffer(&desc,&initial,&vertices), "Vertex buffer");
}

void Scene::draw(ID3D11DeviceContext* ctx) const {
    UINT stride = sizeof(Vertex), offset = 0;
    ctx->IASetVertexBuffers(0,1,vertices.GetAddressOf(),&stride,&offset);
    ctx->Draw(count,0);
}
