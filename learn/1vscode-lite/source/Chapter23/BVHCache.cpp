#include "BVH.h"
#include "MemoryPool.h"
#include <algorithm>

struct BVH::Record
{
    Primitive* primitive;
    AABB bounds;
    Vector3f center;
};

void BVH::BuildCached()
{
    std::vector<Record> rows;
    rows.reserve(mPrimitives.size());
    for (auto* p : mPrimitives)
        rows.push_back({p, p->GetBounds(), p->GetCenter()});
    temporaryBytes = rows.capacity() * sizeof(Record);
    mRootNode = BuildRange(rows.data(), 0, int(rows.size()));
    for (size_t i = 0; i < rows.size(); ++i)
        mPrimitives[i] = rows[i].primitive;
}

BVH::Node* BVH::BuildRange(Record* rows, int start, int count)
{
    auto* node = new (MemoryPool::GetInstance().Allocate(sizeof(Node))) Node();
    node->start = start;
    node->count = count;
    auto* first = rows + start;
    auto* last = first + count;
    AABB box;
    for (auto* p = first; p != last; ++p)
    {
        box.min = glm::min(box.min, p->bounds.min);
        box.max = glm::max(box.max, p->bounds.max);
    }
    node->aabb = box;
    if (count <= 3) return node;
    const auto size = box.max - box.min;
    int axis = size.y > size.x ? 1 : 0;
    if (size.z > size[axis]) axis = 2;
    const float pivot = (box.max[axis] + box.min[axis]) * .5f;
    auto cut = std::partition(first, last, [=](const Record& r) {
        return r.center[axis] < pivot;
    });
    int n = int(cut - first);
    if (n == 0 || n == count)
    {
        n = count / 2;
        std::nth_element(first, first + n, last, [=](const Record& a, const Record& b) {
            return a.center[axis] < b.center[axis];
        });
    }
    node->pLeftChild = BuildRange(rows, start, n);
    node->pRightChild = BuildRange(rows, start + n, count - n);
    return node;
}
