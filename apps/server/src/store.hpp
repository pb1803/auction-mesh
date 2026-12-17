#pragma once
#include <json/json.h>
#include <cstdint>
#include <stdexcept>
#include <string>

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

class Store {
public:
  Store();
  bool healthy() const;
  Json::Value create_room(const std::string& display_name, const std::string& team_name);
  Json::Value join_room(const std::string& code, const std::string& display_name,
                        const std::string& team_name);
  Json::Value snapshot(const std::string& code, const std::string& token) const;
  Json::Value public_snapshot(const std::string& code) const;
  Json::Value recommendations(const std::string& code, const std::string& token) const;
  Json::Value events(const std::string& code, const std::string& token,
                     std::uint64_t after) const;
  Json::Value nominate(const std::string& code, const std::string& token,
                       const std::string& player_id);
  Json::Value bid(const std::string& code, const std::string& token, std::int64_t amount);
  Json::Value close_lot(const std::string& code, const std::string& token);
  Json::Value finish(const std::string& code, const std::string& token);
  std::string issue_ticket(const std::string& code, const std::string& token);
  std::string consume_ticket(const std::string& ticket);
private:
  std::string connection_string_;
};
} // namespace auctionmesh
