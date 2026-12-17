#include "auction/optimizer.hpp"
#include <cassert>
#include <iostream>
using namespace auction;
int main() {
  std::vector<Candidate> pool={
    {"bat",Role::Batter,50,85},
    {"bowl",Role::Bowler,40,80},
    {"all",Role::AllRounder,60,99},
    {"wk",Role::Wicketkeeper,35,65},
    {"expensive",Role::Batter,120,100}
  };
  SquadConstraints req;
  req.budget=190;req.max_players=4;
  req.min_batters=1;req.min_bowlers=1;req.min_all_rounders=1;req.min_wicketkeepers=1;
  auto r=optimize_squad(pool,req);
  assert(r.feasible);
  assert(r.total_cost==185);
  assert(r.total_score==329);
  assert(r.selected_ids.size()==4);
  req.budget=100;
  assert(!optimize_squad(pool,req).feasible);
  req.budget=190;req.min_wicketkeepers=2;
  assert(!optimize_squad(pool,req).feasible);
  std::cout<<"Optimizer tests passed\n";
}
