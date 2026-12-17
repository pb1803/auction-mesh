#pragma once
#include "auction/auction.hpp"
#include <string>
#include <vector>

namespace auction {
struct Candidate {
  std::string id;
  Role role{Role::Batter};
  Money price{0};
  int performance_score{0};
};
struct SquadConstraints {
  Money budget{0};
  std::size_t max_players{11};
  std::size_t min_batters{0};
  std::size_t min_bowlers{0};
  std::size_t min_all_rounders{0};
  std::size_t min_wicketkeepers{0};
};
struct OptimizationResult {
  bool feasible{false};
  Money total_cost{0};
  int total_score{0};
  std::vector<std::string> selected_ids;
  std::size_t nodes_explored{0};
};
// Exact branch-and-bound optimization; intended for <=24 shortlist candidates.
OptimizationResult optimize_squad(std::vector<Candidate> candidates,
                                  const SquadConstraints& constraints);
}
