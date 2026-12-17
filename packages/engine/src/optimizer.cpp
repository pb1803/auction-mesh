#include "auction/optimizer.hpp"
#include <algorithm>
#include <array>
#include <functional>
#include <stdexcept>
namespace auction {
namespace {
int slot(Role role) {
  switch (role) {
    case Role::Batter: return 0;
    case Role::Bowler: return 1;
    case Role::AllRounder: return 2;
    case Role::Wicketkeeper: return 3;
  }
  return 0;
}
}
OptimizationResult optimize_squad(std::vector<Candidate> candidates,
                                  const SquadConstraints& c) {
  if(candidates.size()>24) throw std::invalid_argument("Optimizer supports at most 24 candidates");
  if(c.budget<0 || c.max_players==0) throw std::invalid_argument("Invalid squad constraints");
  for(const auto& player:candidates) {
    if(player.id.empty() || player.price<=0 || player.performance_score<0)
      throw std::invalid_argument("Invalid candidate");
  }
  std::sort(candidates.begin(),candidates.end(),[](const auto& a,const auto& b) {
    if(a.performance_score!=b.performance_score)return a.performance_score>b.performance_score;
    return a.id<b.id;
  });
  const std::size_t n=candidates.size();
  const std::array<std::size_t,4> minimum={c.min_batters,c.min_bowlers,c.min_all_rounders,c.min_wicketkeepers};
  OptimizationResult best;
  std::vector<std::string> picked;
  std::array<std::size_t,4> roles{};
  std::function<void(std::size_t,Money,int)> search=[&](std::size_t index,Money cost,int score) {
    ++best.nodes_explored;
    if(picked.size()>c.max_players || cost>c.budget)return;
    std::size_t deficits=0;
    for(int i=0;i<4;++i) if(roles[i]<minimum[i])deficits+=minimum[i]-roles[i];
    if(deficits>c.max_players-picked.size() || deficits>n-index)return;
    if(index==n || picked.size()==c.max_players) {
      if(deficits!=0)return;
      if(!best.feasible || score>best.total_score ||
         (score==best.total_score && cost<best.total_cost)) {
        best.feasible=true;best.total_score=score;best.total_cost=cost;best.selected_ids=picked;
      }
      return;
    }
    int theoretical=score;
    const std::size_t slots_left=c.max_players-picked.size();
    for(std::size_t i=index;i<n && i<index+slots_left;++i) theoretical+=candidates[i].performance_score;
    if(best.feasible && theoretical<best.total_score)return;
    const auto& p=candidates[index];
    if(p.price<=c.budget-cost) {
      picked.push_back(p.id);++roles[slot(p.role)];
      search(index+1,cost+p.price,score+p.performance_score);
      --roles[slot(p.role)];picked.pop_back();
    }
    search(index+1,cost,score);
  };
  search(0,0,0);
  std::sort(best.selected_ids.begin(),best.selected_ids.end());
  return best;
}
}
