#include "auction/optimizer.hpp"
#include <algorithm>
#include <array>
#include <cassert>
#include <chrono>
#include <cstdint>
#include <iomanip>
#include <iostream>
#include <limits>
#include <random>
#include <set>
#include <stdexcept>
#include <string>
#include <vector>

using namespace auction;
namespace {
int role_index(Role r) {
  switch(r){case Role::Batter:return 0;case Role::Bowler:return 1;
            case Role::AllRounder:return 2;case Role::Wicketkeeper:return 3;}
  return 0;
}
struct Score {bool feasible=false;Money cost=0;int score=0;};
bool better(const Score& a,const Score& b){
  return a.feasible && (!b.feasible || a.score>b.score ||
         (a.score==b.score && a.cost<b.cost));
}
Score exhaustive(const std::vector<Candidate>& players,const SquadConstraints& c){
  if(players.size()>20)throw std::invalid_argument("Brute force reference intentionally small");
  const std::array<std::size_t,4> min={c.min_batters,c.min_bowlers,c.min_all_rounders,c.min_wicketkeepers};
  Score best;
  const std::uint64_t end=std::uint64_t{1}<<players.size();
  for(std::uint64_t mask=0;mask<end;++mask){
    if(static_cast<std::size_t>(__builtin_popcountll(mask))>c.max_players)continue;
    Score trial{true,0,0};
    std::array<std::size_t,4> have{};
    for(std::size_t i=0;i<players.size();++i)if(mask&(std::uint64_t{1}<<i)){
      trial.cost+=players[i].price;
      trial.score+=players[i].performance_score;
      ++have[role_index(players[i].role)];
    }
    if(trial.cost>c.budget)continue;
    for(int role=0;role<4;++role)if(have[role]<min[role])trial.feasible=false;
    if(better(trial,best))best=trial;
  }
  return best;
}
Score simple_greedy(const std::vector<Candidate>& players,const SquadConstraints& c){
  // Deliberately simple reference heuristic: fill mandatory role slots with
  // cheapest candidates, then take highest score/price among the rest.
  const std::array<std::size_t,4> min={c.min_batters,c.min_bowlers,c.min_all_rounders,c.min_wicketkeepers};
  std::vector<std::size_t> indices(players.size());
  for(std::size_t i=0;i<players.size();++i)indices[i]=i;
  std::set<std::size_t> used;
  Score answer{true,0,0};
  for(int role=0;role<4;++role){
    auto eligible=indices;
    std::sort(eligible.begin(),eligible.end(),[&](auto a,auto b){
      if(players[a].price!=players[b].price)return players[a].price<players[b].price;
      return players[a].id<players[b].id;
    });
    std::size_t selected=0;
    for(auto id:eligible){
      if(used.contains(id) || role_index(players[id].role)!=role)continue;
      if(answer.cost+players[id].price>c.budget || used.size()>=c.max_players)continue;
      used.insert(id);answer.cost+=players[id].price;
      answer.score+=players[id].performance_score;
      if(++selected==min[role])break;
    }
    if(selected<min[role])return {};
  }
  std::sort(indices.begin(),indices.end(),[&](auto a,auto b){
    const auto left=static_cast<double>(players[a].performance_score)/players[a].price;
    const auto right=static_cast<double>(players[b].performance_score)/players[b].price;
    return left!=right?left>right:players[a].id<players[b].id;
  });
  for(auto id:indices){
    if(used.size()>=c.max_players)break;
    if(used.contains(id) || answer.cost+players[id].price>c.budget)continue;
    used.insert(id);answer.cost+=players[id].price;
    answer.score+=players[id].performance_score;
  }
  return answer;
}
void evaluate(){
  std::mt19937 generator(20261223);
  std::uniform_int_distribution<int> price(15,110), rating(1,99), budget(90,400);
  std::size_t correct=0,greedy_feasible=0,greedy_matches=0;
  long long total_ns=0;
  std::cout<<"case_id,candidates,budget,max_players,feasible,exact_score,exact_cost,"
             "greedy_feasible,greedy_score,greedy_cost,nodes,elapsed_us\n";
  for(int case_id=0;case_id<100;++case_id){
    const std::size_t n=8+case_id%5; // exhaustive reference: at most 4096 subsets
    std::vector<Candidate> pool;
    for(std::size_t i=0;i<n;++i)
      pool.push_back({"candidate-"+std::to_string(i),static_cast<Role>(i%4),price(generator),rating(generator)});
    SquadConstraints c;c.budget=budget(generator);c.max_players=4+(case_id%3);
    c.min_batters=1;c.min_bowlers=1;c.min_all_rounders=1;c.min_wicketkeepers=1;
    auto reference=exhaustive(pool,c);
    auto started=std::chrono::steady_clock::now();
    auto exact=optimize_squad(pool,c);
    const auto elapsed=std::chrono::duration_cast<std::chrono::nanoseconds>(
      std::chrono::steady_clock::now()-started).count();
    total_ns+=elapsed;
    if(reference.feasible!=exact.feasible ||
       (reference.feasible && (reference.score!=exact.total_score || reference.cost!=exact.total_cost))){
      std::cerr<<"FAIL exact solver vs exhaustive reference case "<<case_id<<"\n";
      throw std::runtime_error("Optimization correctness failed");
    }
    ++correct;
    auto greedy=simple_greedy(pool,c);
    if(greedy.feasible){
      ++greedy_feasible;
      if(exact.feasible && greedy.score==exact.total_score && greedy.cost==exact.total_cost)++greedy_matches;
    }
    std::cout<<case_id<<","<<n<<","<<c.budget<<","<<c.max_players<<","
       <<(exact.feasible?1:0)<<","<<exact.total_score<<","<<exact.total_cost<<","
       <<(greedy.feasible?1:0)<<","<<greedy.score<<","<<greedy.cost<<","
       <<exact.nodes_explored<<","<<std::fixed<<std::setprecision(3)<<elapsed/1000.0<<"\n";
  }
  std::cerr<<"PASS: "<<correct<<"/100 seeded exact solver cases match exhaustive search"
           <<"; greedy feasible "<<greedy_feasible<<"/100; greedy objective+cost matches "
           <<greedy_matches<<" cases; avg exact runtime "<<total_ns/100000.0<<" us\n";
}
}
int main(){try{evaluate();return 0;}catch(const std::exception& e){
  std::cerr<<e.what()<<"\n";return 1;
}}
