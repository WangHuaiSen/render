// 八面体在赤道以下的四个面折到正方形的四个角。零也要选一侧，
// 否则 (0,0,-1) 被 sign(0) 压回中心，解码后会指向相反方向。
float2 sideOf(float2 v) {
    return float2(v.x >= 0 ? 1 : -1, v.y >= 0 ? 1 : -1);
}

float2 encodeOct(float3 n) {
    n /= max(1e-8, dot(abs(n),float3(1,1,1)));
    float2 p = n.z < 0 ? (1-abs(n.yx))*sideOf(n.xy) : n.xy;
    return p*.5+.5;
}

float3 decodeOct(float2 encoded) {
    float2 p = encoded*2-1;
    float3 n = float3(p,1-abs(p.x)-abs(p.y));
    n.xy -= sideOf(p)*saturate(-n.z);
    return normalize(n);
}
