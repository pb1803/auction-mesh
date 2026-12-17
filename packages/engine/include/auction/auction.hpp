#pragma once
#include <cstdint>
#include <mutex>
#include <optional>
#include <string>
#include <unordered_map>
#include <vector>

namespace auction {
using Money = std::int64_t; // all amounts are integer credits, never floating point

enum class Phase { Lobby, Bidding, Complete };
enum class Role { Batter, Bowler, AllRounder, Wicketkeeper };

struct Player {
  std::string id;
  std::string name;
  Role role{Role::Batter};
  Money base_price{0};
  bool sold{false};
  std::string team_id{};
};

struct Team {
  std::string id;
  std::string name;
  Money budget{0};
  std::vector<std::string> player_ids;
};

struct Event {
  std::uint64_t sequence{0};
  std::string kind;
  std::string team_id;
  std::string player_id;
  Money amount{0};
};

struct Snapshot {
  Phase phase{Phase::Lobby};
  std::optional<std::string> active_player_id;
  std::optional<std::string> leader_team_id;
  Money leading_bid{0};
  std::uint64_t version{0};
  std::vector<Player> players;
  std::vector<Team> teams;
  std::vector<Event> events;
};

struct Result {
  bool ok{false};
  std::string code;
  std::string message;
  std::uint64_t version{0};
};

class AuctionEngine {
 public:
  explicit AuctionEngine(Money min_increment = 10, std::size_t roster_limit = 11);
  Result add_team(Team team);
  Result add_player(Player player);
  Result nominate(const std::string& player_id);
  Result bid(const std::string& team_id, Money amount);
  Result close_lot();
  Result finish();
  Snapshot snapshot() const;

 private:
  Result success(const std::string& code);
  Result error(const std::string& code, const std::string& message) const;
  void record(const std::string& kind, const std::string& team_id,
              const std::string& player_id, Money amount);
  mutable std::mutex mutex_;
  Phase phase_{Phase::Lobby};
  Money increment_;
  std::size_t roster_limit_;
  std::optional<std::string> active_;
  std::optional<std::string> leader_;
  Money high_bid_{0};
  std::uint64_t version_{0};
  std::unordered_map<std::string, Player> players_;
  std::unordered_map<std::string, Team> teams_;
  std::vector<Event> events_;
};
} // namespace auction
