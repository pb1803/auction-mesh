#pragma once
#include <atomic>
#include <cstdint>
#include <functional>
#include <memory>
#include <optional>
#include <set>
#include <string>
#include <thread>
#include <vector>

struct redisContext;

namespace auctionmesh {
// Redis is always best-effort for state/caching/fanout. PostgreSQL owns truth.
class RedisBridge final {
public:
  struct Presence { std::set<std::string> teams; bool authoritative{false}; };
  using EventCallback=std::function<void(const std::string&,std::uint64_t)>;
  RedisBridge();
  ~RedisBridge();
  RedisBridge(const RedisBridge&)=delete;
  RedisBridge& operator=(const RedisBridge&)=delete;
  bool enabled() const noexcept {return enabled_;}
  bool reachable() const;
  std::optional<bool> allow(const std::string& scope,const std::string& identity,int limit,int window_seconds);
  std::optional<std::string> snapshot(const std::string& code,std::uint64_t version);
  void cache_snapshot(const std::string& code,std::uint64_t version,const std::string& payload);
  std::optional<std::string> leaderboard(const std::string& code,std::uint64_t version);
  void cache_leaderboard(const std::string& code,std::uint64_t version,const std::string& payload);
  void publish(const std::string& code,std::uint64_t version);
  void touch_presence(const std::string& code,const std::string& team);
  Presence presence(const std::string& code,const std::vector<std::string>& team_ids);
  void subscribe(EventCallback cb);
private:
  struct ReplyDeleter {void operator()(void* reply) const noexcept;};
  struct ContextDeleter {void operator()(redisContext* context) const noexcept;};
  using Reply=std::unique_ptr<void,ReplyDeleter>;
  redisContext* connect() const;
  Reply command(const std::vector<std::string>& args) const;
  std::optional<std::string> read_cached(const std::string& prefix,const std::string& room,std::uint64_t version);
  void write_cached(const std::string& prefix,const std::string& room,std::uint64_t version,const std::string& payload);
  void listen();
  std::string host_{"127.0.0.1"};
  std::string username_;
  std::string password_;
  std::string instance_;
  int port_{6379};
  bool enabled_{false};
  std::atomic<bool> stopping_{false};
  mutable std::atomic<std::int64_t> redis_retry_after_ms_{0};
  std::thread subscriber_;
  EventCallback on_event_;
};
} // namespace auctionmesh
