#include "RenderGraph.h"
#include <algorithm>
#include <sstream>
#include <stdexcept>

void RenderGraph::add(std::string name,Names inputs,Names outputs,std::function<void()> run) {
    for(const auto& p:nodes) if(p.name==name) throw std::runtime_error("Duplicate pass "+name);
    nodes.push_back({std::move(name),std::move(inputs),std::move(outputs),std::move(run)});
}
void RenderGraph::share(std::string resource,std::string slot) {
    slots[resource]=slot;
}

void RenderGraph::compile(const std::string& output) {
    order.clear();
    life.clear();
    std::map<std::string,int> producer;
    for(int i=0;i<int(nodes.size());++i) {
        for(auto& name:nodes[i].writes)
            if(!producer.emplace(name,i).second) throw std::runtime_error("Duplicate write: "+name);
    }

    // 从目标倒推。灰色表示仍在查找上游，再遇到它就意味着互相等待。
    enum Color {White,Gray,Black};
    std::vector<Color> state(nodes.size(),White);
    std::function<void(const std::string&)> visit=[&](const std::string& resource) {
        auto it=producer.find(resource);
        if(it==producer.end()) throw std::runtime_error("Missing input: "+resource);
        int i=it->second;
        if(state[i]==Gray) throw std::runtime_error("Cycle at "+nodes[i].name);
        if(state[i]==Black) return;
        state[i]=Gray;
        for(const auto& dep:nodes[i].reads) visit(dep);
        state[i]=Black;
        order.push_back(i);
    };
    visit(output);

    for(int t=0;t<int(order.size());++t) {
        const auto& p=nodes[order[t]];
        for(auto& r:p.reads) life.at(r).end=t;
        for(auto& r:p.writes) life[r]={t,t};
    }
    // 两个闭区间的端点相等也不安全，同一次绘制会读写同一资源。
    for(auto i=slots.begin();i!=slots.end();++i) {
        if(!life.count(i->first)) continue;
        for(auto j=slots.begin();j!=i;++j) {
            if(i->second!=j->second || !life.count(j->first)) continue;
            auto a=life.at(i->first), b=life.at(j->first);
            if(a.end>=b.start && b.end>=a.start)
                throw std::runtime_error("Overlapping lifetime on "+i->second);
        }
    }
}

void RenderGraph::execute(const GpuMarks* mark) const {
    if(order.empty()) throw std::logic_error("Compile graph before execute");
    for(int i:order){
        const auto& p=nodes[i];
        if(mark)(*mark)(p.name.c_str(),true);
        p.draw();
        if(mark)(*mark)(p.name.c_str(),false);
    }
}

std::string RenderGraph::describe() const {
    std::ostringstream o;
    auto names=[&](const Names& items) {
        o << "[";
        for(size_t i=0;i<items.size();++i) o << (i?",":"") << '"' << items[i] << '"';
        o << "]";
    };
    o<<"{\n  \"passes\":[";
    bool next=false;
    for(int i:order){
        const auto& p=nodes[i];
        if(next)o<<",";
        o<<"\n    {\"name\":\""<<p.name<<"\",\"reads\":";
        names(p.reads);o<<",\"writes\":";names(p.writes);o<<"}";
        next=true;
    }
    Names cut;
    for(int i=0;i<int(nodes.size());++i)
        if(std::find(order.begin(),order.end(),i)==order.end())cut.push_back(nodes[i].name);
    o<<"\n  ],\n  \"culled\":";names(cut);
    o<<",\n  \"resources\":{";
    next=false;
    for(const auto& pair:life){
        if(next)o<<",";
        o<<"\n    \""<<pair.first<<"\":{\"first\":"<<pair.second.start
         <<",\"last\":"<<pair.second.end;
        if(slots.count(pair.first))o<<",\"slot\":\""<<slots.at(pair.first)<<"\"";
        o<<"}";next=true;
    }
    o<<"\n  }\n}\n";
    return o.str();
}
