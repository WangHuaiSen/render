#include <algorithm>
#include <cstdint>
#include <iostream>
#include <numeric>
#include <stdexcept>
#include <string>
#include <vector>

using Id = std::uint16_t;
using List = std::vector<Id>;

struct Pixel { int x, y; };

Pixel pixelFromNumber(int number, int width) {
    return {number % width, number / width};
}

// 包含左边和上边，不包含右边和下边。相邻的灯可以共用一条边。
struct Rect {
    int left, top, right, bottom;
    bool covers(Pixel p) const {
        return left <= p.x && p.x < right && top <= p.y && p.y < bottom;
    }
};

struct Tile {
    List ids;
    bool overflow = false;
};

struct Grid {
    int side, columns;
    std::vector<Tile> tiles;

    const Tile& at(Pixel p) const {
        int column = p.x / side;
        int row = p.y / side;
        return tiles[row * columns + column];
    }
};

Grid build(int width, int height, int side, std::size_t capacity,
           const std::vector<Rect>& lights) {
    if (width <= 0 || height <= 0 || side <= 0 || lights.size() > 65536)
        throw std::invalid_argument("Invalid grid or light count");

    // 例如一行 17 个像素，边长 8，最后剩下的一个像素也要有自己的块。
    int columns = (width + side - 1) / side;
    int rows = (height + side - 1) / side;
    Grid grid{side, columns, std::vector<Tile>(columns * rows)};

    for (std::size_t i = 0; i < lights.size(); ++i) {
        Rect r = lights[i];
        int x0 = std::max(0, r.left), x1 = std::min(width, r.right);
        int y0 = std::max(0, r.top),  y1 = std::min(height, r.bottom);
        if (x0 >= x1 || y0 >= y1) continue;

        // x1 是第一个不受光的列，所以最后一个受光像素的列号是 x1 - 1。
        for (int row = y0 / side; row <= (y1 - 1) / side; ++row) {
            for (int col = x0 / side; col <= (x1 - 1) / side; ++col) {
                Tile& t = grid.tiles[row * columns + col];
                if (t.ids.size() < capacity) t.ids.push_back(static_cast<Id>(i));
                else t.overflow = true;
            }
        }
    }
    return grid;
}

const List& candidates(const Tile& tile, const List& all) {
    // 只让装不下的块重查全部灯。直接使用截短的列表会让画面少掉一部分光。
    if (tile.overflow) return all;
    return tile.ids;
}

List hits(Pixel p, const List& ids, const std::vector<Rect>& lights) {
    List result;
    for (Id id : ids)
        if (lights.at(id).covers(p)) result.push_back(id);
    return result;
}

void require(bool ok, const char* label) {
    if (!ok) throw std::runtime_error(label);
}

struct Stats {
    std::size_t fullChecks = 0, tiledChecks = 0;
    int overflowTiles = 0, brokenPixels = 0;
};

Stats compare(int width, int height, int side, std::size_t capacity,
              const std::vector<Rect>& lights) {
    Grid grid = build(width, height, side, capacity, lights);
    List all(lights.size());
    std::iota(all.begin(), all.end(), Id{0});
    Stats stats;
    for (const Tile& t : grid.tiles)
        if (t.overflow) ++stats.overflowTiles;

    for (int i = 0; i < width * height; ++i) {
        Pixel p = pixelFromNumber(i, width);
        const Tile& t = grid.at(p);
        const List& ids = candidates(t, all);
        List expected = hits(p, all, lights);
        // 比较具体灯号，单看数量可能漏掉“数量相同、灯却不同”的情况。
        require(hits(p, ids, lights) == expected, "Pixel mismatch");
        stats.fullChecks += all.size();
        stats.tiledChecks += ids.size();

        // 故意不回退一次，单独数出会出错的像素，不参与上面的统计。
        if (t.overflow && hits(p, t.ids, lights) != expected) ++stats.brokenPixels;
    }
    return stats;
}

void selfTest() {
    Pixel p = pixelFromNumber(6, 4);
    require(p.x == 2 && p.y == 1, "Pixel mapping");

    std::vector<Rect> edges{{-3,-2,8,8}, {8,0,16,8}, {16,8,20,14},
                            {-5,1,0,3}, {17,6,25,9}, {8,0,8,1}};
    Grid g = build(17, 9, 8, 2, edges);
    require(g.columns == 3 && g.tiles.size() == 6, "Partial tiles");
    require(g.at({7,0}).ids == List{0} && g.at({8,0}).ids == List{1}, "Shared edge");
    require(g.at({16,8}).ids == List{2}, "Bottom right");
    compare(17, 9, 8, 2, edges);
    require(compare(17, 9, 8, 2, {}).tiledChecks == 0, "Empty scene");

    std::vector<Rect> many(300, {-2,-2,0,0});
    many[299] = {0,0,1,1};
    require(build(8, 8, 8, 1, many).at({0,0}).ids == List{299}, "16-bit index");
    compare(8, 8, 8, 1, many);

    std::vector<Rect> crowd(1000, {8,8,16,16});
    Stats s = compare(32, 24, 8, 16, crowd);
    require(s.overflowTiles == 1 && s.brokenPixels == 64, "Overflow control");
    require(s.tiledChecks == 64000, "Only one tile should fall back");
    std::cout << "Pixel 6, width 4 -> (2, 1)\n"
              << "1000 lights, capacity 16: " << s.overflowTiles << " overflow tile\n"
              << "Wrong pixels without fallback: " << s.brokenPixels << ", with fallback: 0\n";
}

int main(int argc, char** argv) try {
    std::string choice = argc == 2 ? argv[1] : "all";
    if (argc > 2 || (choice != "all" && choice != "8" && choice != "16" &&
                     choice != "32" && choice != "64"))
        throw std::invalid_argument("Usage: TileLights [8|16|32|64|all]");
    selfTest();

    // 用固定的 11 列、8 行灯阵做对照。四组只改变块的大小。
    std::vector<Rect> lamps;
    for (int y = 0; y < 8; ++y)
        for (int x = 0; x < 11; ++x)
            lamps.push_back({9*x-3, 8*y-2, 9*x+12, 8*y+10});

    std::cout << "97 x 65 pixels, 88 rectangles, capacity 128\n";
    for (int side : {8,16,32,64}) {
        if (choice != "all" && choice != std::to_string(side)) continue;
        Stats s = compare(97, 65, side, 128, lamps);
        require(s.overflowTiles == 0, "Unexpected overflow");
        std::cout << "side=" << side << "  all=" << s.fullChecks
                  << "  tiled=" << s.tiledChecks << "  mismatches=0\n";
    }
    std::cout << "PASS\n";
    return 0;
} catch (const std::exception& e) {
    std::cerr << e.what() << '\n';
    return 1;
}
