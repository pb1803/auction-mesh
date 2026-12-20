#pragma once
#include <json/json.h>
#include <cstdint>
#include <stdexcept>
#include <string>
#include <vector>

namespace auctionmesh {
class ApiError : public std::runtime_error {
public:
  ApiError(int status, std::string code, std::string message);
  int status() const noexcept { return status_; }
  const std::string& code() const noexcept { return code_; }
private:
  int status_;
  std::string code_;
};

class RedisBridge;
struct SocketIdentity {std::string room;std::string team;};
struct RoomChange {std::string code;std::uint64_t version;};
class Store {
public:
  explicit Store(RedisBridge* redis=nullptr);
  bool healthy() const;
  Json::Value create_room(const std::string& display_name, const std::string& team_name);
  Json::Value join_room(const std::string& code, const std::string& display_name,
                        const std::string& team_name);
  Json::Value snapshot(const std::string& code, const std::string& token) const;
  Json::Value public_snapshot(const std::string& code) const;
  Json::Value recommendations(const std::string& code, const std::string& token) const;
  Json::Value leaderboard(const std::string& code,const std::string& token) const;
  Json::Value presence(const std::string& code,const std::string& token) const;
  std::vector<RoomChange> expire_lots();
  Json::Value events(const std::string& code, const std::string& token,
                     std::uint64_t after) const;
  Json::Value nominate(const std::string& code, const std::string& token,
                       const std::string& player_id);
  Json::Value bid(const std::string& code, const std::string& token, std::int64_t amount,
                  const std::string& idempotency_key="");
  Json::Value close_lot(const std::string& code, const std::string& token);
  Json::Value finish(const std::string& code, const std::string& token);
  std::string issue_ticket(const std::string& code, const std::string& token);
  SocketIdentity consume_ticket(const std::string& ticket);
private:
  std::string connection_string_;
  RedisBridge* redis_{nullptr};
  int lot_seconds_{60};
};
} // namespace auctionmesh
