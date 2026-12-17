#include "auction/auction.hpp"
#include <algorithm>
#include <limits>
#include <utility>

namespace auction {
AuctionEngine::AuctionEngine(Money min_increment, std::size_t roster_limit)
    : increment_(min_increment), roster_limit_(roster_limit) {
  if (increment_ <= 0) increment_ = 1;
  if (roster_limit_ == 0) roster_limit_ = 1;
}

Result AuctionEngine::success(const std::string& code) {
  return {true, code, "", version_};
}
Result AuctionEngine::error(const std::string& code, const std::string& message) const {
  return {false, code, message, version_};
}
void AuctionEngine::record(const std::string& kind, const std::string& team_id,
                           const std::string& player_id, Money amount) {
  events_.push_back({++version_, kind, team_id, player_id, amount});
}
Result AuctionEngine::add_team(Team team) {
  std::lock_guard lock(mutex_);
  if (phase_ != Phase::Lobby) return error("invalid_phase", "Teams can only join in lobby");
  if (team.id.empty() || team.name.empty() || team.budget <= 0 ||
      !team.player_ids.empty()) return error("invalid_team", "Invalid team");
  if (teams_.contains(team.id)) return error("duplicate", "Team ID already exists");
  const auto id = team.id;
  teams_.emplace(id, std::move(team));
  record("team_added", id, "", 0);
  return success("team_added");
}
Result AuctionEngine::add_player(Player player) {
  std::lock_guard lock(mutex_);
  if (phase_ != Phase::Lobby) return error("invalid_phase", "Players are locked after auction begins");
  if (player.id.empty() || player.name.empty() || player.base_price <= 0 ||
      player.sold || !player.team_id.empty()) return error("invalid_player", "Invalid player");
  if (players_.contains(player.id)) return error("duplicate", "Player ID already exists");
  const auto id = player.id;
  players_.emplace(id, std::move(player));
  record("player_added", "", id, 0);
  return success("player_added");
}
Result AuctionEngine::nominate(const std::string& player_id) {
  std::lock_guard lock(mutex_);
  if (phase_ == Phase::Complete) return error("finished", "Auction is over");
  if (active_) return error("lot_active", "Close the current lot first");
  if (teams_.size() < 2) return error("not_ready", "At least two teams are required");
  const auto it = players_.find(player_id);
  if (it == players_.end()) return error("not_found", "Unknown player");
  if (it->second.sold) return error("already_sold", "Player has already been sold");
  if (std::any_of(events_.begin(), events_.end(), [&](const Event& e) {
        return e.kind == "unsold" && e.player_id == player_id;
      })) return error("already_passed", "Unsold player has already passed");
  phase_ = Phase::Bidding;
  active_ = player_id;
  leader_.reset();
  high_bid_ = 0;
  record("nominated", "", player_id, it->second.base_price);
  return success("nominated");
}
Result AuctionEngine::bid(const std::string& team_id, Money amount) {
  std::lock_guard lock(mutex_);
  if (phase_ != Phase::Bidding || !active_) return error("no_active_lot", "No player is open for bids");
  auto team = teams_.find(team_id);
  if (team == teams_.end()) return error("not_found", "Unknown team");
  if (team->second.player_ids.size() >= roster_limit_)
    return error("roster_full", "Team roster is full");
  if (leader_ && *leader_ == team_id) return error("already_leading", "Team is already leading");
  const Money base = players_.at(*active_).base_price;
  const Money threshold = !leader_ ? base :
      (high_bid_ > std::numeric_limits<Money>::max() - increment_
       ? std::numeric_limits<Money>::max() : high_bid_ + increment_);
  if (amount < threshold || (leader_ && high_bid_ > std::numeric_limits<Money>::max() - increment_))
    return error("bid_too_low", "Bid does not reach required increment");
  if (amount > team->second.budget) return error("insufficient_budget", "Insufficient budget");
  high_bid_ = amount;
  leader_ = team_id;
  record("bid_accepted", team_id, *active_, amount);
  return success("bid_accepted");
}
Result AuctionEngine::close_lot() {
  std::lock_guard lock(mutex_);
  if (!active_ || phase_ != Phase::Bidding) return error("no_active_lot", "No active lot");
  const auto player_id = *active_;
  if (leader_) {
    auto& team = teams_.at(*leader_);
    auto& player = players_.at(player_id);
    if (high_bid_ > team.budget) return error("invariant_failed", "Budget invariant violated");
    team.budget -= high_bid_;
    team.player_ids.push_back(player_id);
    player.sold = true;
    player.team_id = *leader_;
    record("sold", *leader_, player_id, high_bid_);
  } else {
    record("unsold", "", player_id, 0);
  }
  active_.reset();
  leader_.reset();
  high_bid_ = 0;
  return success("lot_closed");
}
Result AuctionEngine::finish() {
  std::lock_guard lock(mutex_);
  if (active_) return error("lot_active", "Close current lot first");
  if (phase_ == Phase::Complete) return error("finished", "Already finished");
  phase_ = Phase::Complete;
  record("completed", "", "", 0);
  return success("completed");
}
Snapshot AuctionEngine::snapshot() const {
  std::lock_guard lock(mutex_);
  Snapshot s;
  s.phase = phase_;
  s.active_player_id = active_;
  s.leader_team_id = leader_;
  s.leading_bid = high_bid_;
  s.version = version_;
  s.events = events_;
  for (const auto& [id, player] : players_) s.players.push_back(player);
  for (const auto& [id, team] : teams_) s.teams.push_back(team);
  std::sort(s.players.begin(), s.players.end(), [](const auto& a, const auto& b) { return a.id < b.id; });
  std::sort(s.teams.begin(), s.teams.end(), [](const auto& a, const auto& b) { return a.id < b.id; });
  return s;
}
} // namespace auction
