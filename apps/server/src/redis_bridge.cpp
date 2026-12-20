#include "redis_bridge.hpp"
#include <hiredis/hiredis.h>
#include <openssl/rand.h>
#include <openssl/sha.h>
#include <array>
#include <chrono>
#include <cctype>
#include <cstdlib>
#include <cstring>
#include <iostream>
#include <sstream>
#include <thread>
#include <sys/select.h>
#include <unordered_map>

namespace auctionmesh {
namespace {
constexpr const char* kChannel="auctionmesh:v1:events";
constexpr const char* kRateScript=R"LUA(
local count=redis.call('INCR',KEYS[1])
if count==1 then redis.call('EXPIRE',KEYS[1],ARGV[1]) end
return count
)LUA";
constexpr const char* kCacheScript=R"LUA(
local current=redis.call('HGET',KEYS[1],'version')
if (not current) or tonumber(current)<=tonumber(ARGV[1]) then
  redis.call('HSET',KEYS[1],'version',ARGV[1],'payload',ARGV[2])
  redis.call('EXPIRE',KEYS[1],ARGV[3])
  return 1
end
return 0
)LUA";
std::string opaque(const std::string& input) {
  std::array<unsigned char,SHA256_DIGEST_LENGTH> digest{};
  SHA256(reinterpret_cast<const unsigned char*>(input.data()),input.size(),digest.data());
  constexpr char digits[]="0123456789abcdef";
  std::string out;out.reserve(32);
  for(int i=0;i<16;i++) {out+=digits[digest[i]>>4];out+=digits[digest[i]&15];}
  return out;
}
int env_port(){
  const char* env=std::getenv("REDIS_PORT");
  if(!env || !*env)return 6379;
  try {const auto port=std::stoi(env);if(port>0&&port<=65535)return port;}catch(...){}
  return 6379;
}
std::int64_t monotonic_ms(){
  return std::chrono::duration_cast<std::chrono::milliseconds>(
    std::chrono::steady_clock::now().time_since_epoch()).count();
}
std::string room_key(const std::string& prefix,const std::string& code) {
  return "auctionmesh:v1:"+prefix+":"+code;
}
bool is_room_code(const std::string& code){
 if(code.size()!=8)return false;
 for(unsigned char ch:code)if(!std::isxdigit(ch))return false;
 return true;
}
} // namespace
void RedisBridge::ReplyDeleter::operator()(void* ptr) const noexcept {if(ptr)freeReplyObject(ptr);}
void RedisBridge::ContextDeleter::operator()(redisContext* ptr) const noexcept {if(ptr)redisFree(ptr);}
RedisBridge::RedisBridge() {
 const char* host=std::getenv("REDIS_HOST");
 if(!host || !*host)return; // PostgreSQL-only mode is fully supported.
 host_=host;enabled_=true;port_=env_port();
 if(const char* user=std::getenv("REDIS_USERNAME"))username_=user;
 if(const char* pass=std::getenv("REDIS_PASSWORD"))password_=pass;
 std::array<unsigned char,12> bytes{};
 if(RAND_bytes(bytes.data(),static_cast<int>(bytes.size()))==1) {
  constexpr char digits[]="0123456789abcdef";
  for(auto b:bytes){instance_+=digits[b>>4];instance_+=digits[b&15];}
 } else instance_="instance";
}
RedisBridge::~RedisBridge(){
 stopping_=true;
 if(subscriber_.joinable())subscriber_.join();
}
redisContext* RedisBridge::connect() const {
 timeval timeout{0,350000};
 redisContext* context=redisConnectWithTimeout(host_.c_str(),port_,timeout);
 if(!context)return nullptr;
 if(context->err){redisFree(context);return nullptr;}
 redisSetTimeout(context,timeout);
 if(!password_.empty()){
  Reply auth(username_.empty()
   ?redisCommand(context,"AUTH %b",password_.data(),password_.size())
   :redisCommand(context,"AUTH %b %b",username_.data(),username_.size(),password_.data(),password_.size()));
  auto* result=static_cast<redisReply*>(auth.get());
  if(!result || result->type==REDIS_REPLY_ERROR){redisFree(context);return nullptr;}
 }
 return context;
}
RedisBridge::Reply RedisBridge::command(const std::vector<std::string>& args) const {
 if(!enabled_ || args.empty())return Reply(nullptr);
 // A per-thread connection avoids a network handshake for every high-frequency bid.
 struct ThreadState {
  std::unordered_map<const RedisBridge*,std::unique_ptr<redisContext,ContextDeleter>> handles;
 };
 thread_local ThreadState state;
 auto& context=state.handles[this];
 if(!context || context->err){
  if(monotonic_ms()<redis_retry_after_ms_.load())return Reply(nullptr);
  context.reset(connect());
 }
 if(!context){
  redis_retry_after_ms_=monotonic_ms()+1500;
  return Reply(nullptr);
 }
 std::vector<const char*> argv;std::vector<std::size_t> lengths;
 for(const auto& a:args){argv.push_back(a.data());lengths.push_back(a.size());}
 Reply answer(redisCommandArgv(context.get(),static_cast<int>(args.size()),argv.data(),lengths.data()));
 auto* reply=static_cast<redisReply*>(answer.get());
 if(!reply || reply->type==REDIS_REPLY_ERROR || context->err){
  context.reset();
  redis_retry_after_ms_=monotonic_ms()+1500;
  return Reply(nullptr);
 }
 return answer;
}
bool RedisBridge::reachable() const {
 const auto response=command({"PING"});
 const auto* r=static_cast<redisReply*>(response.get());
 return r && r->type==REDIS_REPLY_STATUS && std::string(r->str,r->len)=="PONG";
}
std::optional<bool> RedisBridge::allow(const std::string& scope,const std::string& identity,int limit,int window_seconds){
 if(!enabled_)return std::nullopt; // unavailable: caller must apply local limiter.
 const auto reply=command({"EVAL",kRateScript,"1",
   room_key("limit",opaque(scope+":"+identity)),std::to_string(window_seconds)});
 const auto* r=static_cast<redisReply*>(reply.get());
 if(!r || r->type!=REDIS_REPLY_INTEGER)return std::nullopt;
 return r->integer<=limit;
}
std::optional<std::string> RedisBridge::read_cached(
 const std::string& prefix,const std::string& room,std::uint64_t version){
 const auto reply=command({"HMGET",room_key(prefix,room),"version","payload"});
 const auto* r=static_cast<redisReply*>(reply.get());
 if(!r || r->type!=REDIS_REPLY_ARRAY || r->elements!=2)return std::nullopt;
 if(!r->element[0] || !r->element[1] || r->element[0]->type!=REDIS_REPLY_STRING ||
    r->element[1]->type!=REDIS_REPLY_STRING)return std::nullopt;
 if(std::string(r->element[0]->str,r->element[0]->len)!=std::to_string(version))return std::nullopt;
 return std::string(r->element[1]->str,r->element[1]->len);
}
void RedisBridge::write_cached(
 const std::string& prefix,const std::string& room,std::uint64_t version,const std::string& payload){
 if(!enabled_)return;
 // Atomic monotonic CAS prevents a slow earlier request from overwriting a newer version.
 command({"EVAL",kCacheScript,"1",room_key(prefix,room),std::to_string(version),payload,"15"});
}
std::optional<std::string> RedisBridge::snapshot(const std::string& code,std::uint64_t version){
 return read_cached("snapshot",code,version);
}
void RedisBridge::cache_snapshot(const std::string& code,std::uint64_t version,const std::string& body){
 write_cached("snapshot",code,version,body);
}
std::optional<std::string> RedisBridge::leaderboard(const std::string& code,std::uint64_t version){
 return read_cached("leaderboard",code,version);
}
void RedisBridge::cache_leaderboard(const std::string& code,std::uint64_t version,const std::string& body){
 write_cached("leaderboard",code,version,body);
}
void RedisBridge::publish(const std::string& code,std::uint64_t version){
 if(!enabled_)return;
 command({"PUBLISH",kChannel,instance_+"|"+code+"|"+std::to_string(version)});
}
void RedisBridge::touch_presence(const std::string& code,const std::string& team){
 if(!enabled_ || !is_room_code(code) || team.empty())return;
 command({"SET",room_key("presence",code)+":"+team,"1","EX","45"});
}
RedisBridge::Presence RedisBridge::presence(const std::string& code,const std::vector<std::string>& teams){
 Presence result;
 if(!enabled_ || !is_room_code(code))return result;
 // Heartbeats expire automatically. Count only after all replies succeed.
 for(const auto& team:teams){
  const auto answer=command({"EXISTS",room_key("presence",code)+":"+team});
  const auto* r=static_cast<redisReply*>(answer.get());
  if(!r || r->type!=REDIS_REPLY_INTEGER)return Presence{};
  if(r->integer>0)result.teams.insert(team);
 }
 result.authoritative=true;return result;
}
void RedisBridge::subscribe(EventCallback cb) {
 if(!enabled_)return;
 on_event_=std::move(cb);
 subscriber_=std::thread([this]{listen();});
}
void RedisBridge::listen(){
 while(!stopping_){
  std::unique_ptr<redisContext,ContextDeleter> conn(connect());
  if(!conn){std::this_thread::sleep_for(std::chrono::seconds(1));continue;}
  Reply subscribe_reply(redisCommand(conn.get(),"SUBSCRIBE %s",kChannel));
  const auto* r=static_cast<redisReply*>(subscribe_reply.get());
  if(!r || r->type==REDIS_REPLY_ERROR){
   std::this_thread::sleep_for(std::chrono::seconds(1));continue;
  }
  bool io_broken=false;
  while(!stopping_ && !io_broken){
   // Poll a dedicated subscriber socket. Do not reconnect on idle timeouts:
   // doing so would randomly miss inter-instance notifications.
   fd_set readable;
   FD_ZERO(&readable);
   FD_SET(conn->fd,&readable);
   timeval poll_timeout{0,300000};
   const int available=select(conn->fd+1,&readable,nullptr,nullptr,&poll_timeout);
   if(available==0)continue;
   if(available<0 || redisBufferRead(conn.get())!=REDIS_OK)break;
   while(!stopping_){
    void* ptr=nullptr;
    if(redisGetReplyFromReader(conn.get(),&ptr)!=REDIS_OK){
      if(ptr)freeReplyObject(ptr);
      io_broken=true;
      break;
    }
    if(!ptr)break;
    Reply reply(ptr);
   const auto* message=static_cast<redisReply*>(reply.get());
   if(!message || message->type!=REDIS_REPLY_ARRAY || message->elements!=3)continue;
   if(!message->element[0] || message->element[0]->type!=REDIS_REPLY_STRING ||
      std::string(message->element[0]->str)!="message")continue;
   const auto* body=message->element[2];
   if(!body || body->type!=REDIS_REPLY_STRING)continue;
   const std::string payload(body->str,body->len);
   const auto first=payload.find('|'),second=payload.find('|',first==std::string::npos?0:first+1);
   if(first==std::string::npos || second==std::string::npos)continue;
   const auto instance=payload.substr(0,first),room=payload.substr(first+1,second-first-1);
   if(instance==instance_ || !is_room_code(room))continue;
   try {
    const auto version=std::stoull(payload.substr(second+1));
    if(on_event_)on_event_(room,version);
   }catch(const std::exception& e){
    std::cerr<<"Redis notification ignored: "<<e.what()<<'\n';
   }
   } // Drain all complete messages from the current read buffer.
  }
  std::this_thread::sleep_for(std::chrono::milliseconds(300));
 }
}
} // namespace auctionmesh
