#include "store.hpp"
#include <drogon/drogon.h>
#include <drogon/WebSocketController.h>
#include <drogon/WebSocketConnection.h>
#include <cstdlib>
#include <chrono>
#include <deque>
#include <functional>
#include <iostream>
#include <memory>
#include <mutex>
#include <set>
#include <string>
#include <unordered_map>
using namespace drogon;
using auctionmesh::ApiError;
using auctionmesh::Store;

namespace {
std::unique_ptr<Store> store;
std::mutex peers_mutex;
std::unordered_map<std::string,std::set<WebSocketConnectionPtr>> rooms;
std::unordered_map<WebSocketConnectionPtr,std::string> socket_rooms;
std::mutex rate_mutex;
std::unordered_map<std::string,std::deque<std::chrono::steady_clock::time_point>> rate_history;
using Callback=std::function<void(const HttpResponsePtr&)>;

HttpResponsePtr json_reply(const Json::Value& json,int status=200) {
  auto response=HttpResponse::newHttpJsonResponse(json);
  response->setStatusCode(static_cast<HttpStatusCode>(status));
  response->addHeader("Cache-Control","no-store");
  response->addHeader("X-Content-Type-Options","nosniff");
  return response;
}
void send(const Callback& done,const Json::Value& value,int code=200) {
  done(json_reply(value,code));
}
void execute(const Callback& done,const std::function<Json::Value()>& work,
             const std::string& changed_room="") {
  Json::Value result;
  try {result=work();}
  catch(const ApiError& err) {
    Json::Value j;j["ok"]=false;j["code"]=err.code();j["message"]=err.what();
    send(done,j,err.status());return;
  } catch(const std::exception& err) {
    std::cerr<<"Unexpected API failure: "<<err.what()<<'\n';
    Json::Value j;j["ok"]=false;j["code"]="internal_error";j["message"]="Request could not be completed";
    send(done,j,500);return;
  }
  send(done,result);
  const auto room_code = changed_room == "joined" ? result["roomCode"].asString() : changed_room;
  if(room_code.empty())return;
  try {
    Json::Value message;
    message["type"]="snapshot";
    message["data"]=store->public_snapshot(room_code);
    Json::StreamWriterBuilder builder;builder["indentation"]="";
    const auto payload=Json::writeString(builder,message);
    std::lock_guard lock(peers_mutex);
    const auto match=rooms.find(room_code);
    if(match!=rooms.end())
      for(const auto& conn:match->second) if(conn->connected())conn->send(payload);
  } catch(const std::exception& err) {
    std::cerr<<"Post-commit websocket notification failed: "<<err.what()<<'\n';
  }
}
void throttle_public_request(const HttpRequestPtr& req) {
  const auto client=req->getPeerAddr().toIp();
  const auto now=std::chrono::steady_clock::now();
  std::lock_guard lock(rate_mutex);
  auto& hits=rate_history[client];
  while(!hits.empty() && now-hits.front()>std::chrono::minutes(1))hits.pop_front();
  if(hits.size()>=20)throw ApiError(429,"rate_limited","Too many room requests; try again later");
  hits.push_back(now);
}
std::string bearer(const HttpRequestPtr& req) {
  auto value=req->getHeader("authorization");
  if(value.rfind("Bearer ",0)!=0)throw ApiError(401,"unauthorized","Bearer token required");
  return value.substr(7);
}
std::string body_string(const HttpRequestPtr& req,const char* name) {
  auto j=req->getJsonObject();
  if(!j || !(*j).isObject() || !(*j).isMember(name) || !(*j)[name].isString())
    throw ApiError(400,"bad_request",std::string(name)+" must be a string");
  return (*j)[name].asString();
}
std::int64_t body_bid(const HttpRequestPtr& req) {
  auto j=req->getJsonObject();
  if(!j || !(*j).isMember("amount") || !(*j)["amount"].isIntegral())
    throw ApiError(400,"bad_request","amount must be an integer");
  return (*j)["amount"].asInt64();
}
std::uint64_t after_number(const HttpRequestPtr& req) {
  auto text=req->getParameter("after");
  if(text.empty())return 0;
  if(text.size()>18)throw ApiError(400,"bad_cursor","Invalid event cursor");
  for(unsigned char c:text)if(c<'0'||c>'9')throw ApiError(400,"bad_cursor","Invalid event cursor");
  return std::stoull(text);
}
bool acceptable_origin(const HttpRequestPtr& req) {
  const auto origin=req->getHeader("origin");
  const char* configured=std::getenv("APP_ORIGIN");
  if(configured && *configured)return origin==configured;
  return origin=="http://localhost:3000" || origin=="http://127.0.0.1:3000";
}

class RoomSocket final:public WebSocketController<RoomSocket> {
public:
  void handleNewMessage(const WebSocketConnectionPtr&,
                        std::string&&,const WebSocketMessageType&) override {
    // Sockets are read-only: REST commands are the only state mutation interface.
  }
  void handleNewConnection(const HttpRequestPtr& req,
                           const WebSocketConnectionPtr& connection) override {
    if(!acceptable_origin(req)) {connection->shutdown();return;}
    try {
      const auto room=store->consume_ticket(req->getParameter("ticket"));
      {
        std::lock_guard lock(peers_mutex);
        rooms[room].insert(connection);socket_rooms[connection]=room;
      }
      Json::Value message;message["type"]="snapshot";
      message["data"]=store->public_snapshot(room);
      connection->send(message.toStyledString());
    } catch(...) {connection->shutdown();}
  }
  void handleConnectionClosed(const WebSocketConnectionPtr& connection) override {
    std::lock_guard lock(peers_mutex);
    auto it=socket_rooms.find(connection);
    if(it==socket_rooms.end())return;
    auto room=rooms.find(it->second);
    if(room!=rooms.end()) {
      room->second.erase(connection);
      if(room->second.empty())rooms.erase(room);
    }
    socket_rooms.erase(it);
  }
  WS_PATH_LIST_BEGIN
  WS_PATH_ADD("/ws",Get);
  WS_PATH_LIST_END
};
} // namespace

int main() {
  try {store=std::make_unique<Store>();}
  catch(const std::exception& e) {std::cerr<<"Startup: "<<e.what()<<'\n';return 1;}
  app().registerHandler("/api/health",[](const HttpRequestPtr&,Callback&& done) {
    Json::Value j;j["service"]="auctionmesh-api";j["ok"]=true;
    send(done,j);
  },{Get});
  app().registerHandler("/api/ready",[](const HttpRequestPtr&,Callback&& done) {
    Json::Value j;j["service"]="auctionmesh-api";j["ok"]=store->healthy();
    send(done,j,j["ok"].asBool()?200:503);
  },{Get});
  app().registerHandler("/api/rooms",[](const HttpRequestPtr& req,Callback&& done) {
    execute(done,[&]{throttle_public_request(req);return store->create_room(body_string(req,"displayName"),body_string(req,"teamName"));});
  },{Post});
  app().registerHandler("/api/rooms/join",[](const HttpRequestPtr& req,Callback&& done) {
    execute(done,[&]{throttle_public_request(req);return store->join_room(body_string(req,"roomCode"),body_string(req,"displayName"),body_string(req,"teamName"));},"joined");
  },{Post});
  app().registerHandler("/api/rooms/{1}",[](const HttpRequestPtr& req,Callback&& done,std::string code) {
    execute(done,[&]{return store->snapshot(code,bearer(req));});
  },{Get});
  app().registerHandler("/api/rooms/{1}/recommendations",[](const HttpRequestPtr& req,Callback&& done,std::string code) {
    execute(done,[&]{return store->recommendations(code,bearer(req));});
  },{Get});
  app().registerHandler("/api/rooms/{1}/events",[](const HttpRequestPtr& req,Callback&& done,std::string code) {
    execute(done,[&]{return store->events(code,bearer(req),after_number(req));});
  },{Get});
  app().registerHandler("/api/rooms/{1}/nominate",[](const HttpRequestPtr& req,Callback&& done,std::string code) {
    execute(done,[&]{return store->nominate(code,bearer(req),body_string(req,"playerId"));},code);
  },{Post});
  app().registerHandler("/api/rooms/{1}/bid",[](const HttpRequestPtr& req,Callback&& done,std::string code) {
    execute(done,[&]{return store->bid(code,bearer(req),body_bid(req));},code);
  },{Post});
  app().registerHandler("/api/rooms/{1}/close",[](const HttpRequestPtr& req,Callback&& done,std::string code) {
    execute(done,[&]{return store->close_lot(code,bearer(req));},code);
  },{Post});
  app().registerHandler("/api/rooms/{1}/finish",[](const HttpRequestPtr& req,Callback&& done,std::string code) {
    execute(done,[&]{return store->finish(code,bearer(req));},code);
  },{Post});
  app().registerHandler("/api/rooms/{1}/ws-ticket",[](const HttpRequestPtr& req,Callback&& done,std::string code) {
    execute(done,[&]{Json::Value j;j["ticket"]=store->issue_ticket(code,bearer(req));return j;});
  },{Post});
  const char* raw_port=std::getenv("PORT");
  const int port=raw_port?std::atoi(raw_port):8080;
  const char* raw_bind=std::getenv("AUCTIONMESH_BIND");
  const std::string bind=raw_bind?raw_bind:"127.0.0.1";
  app().setLogLevel(trantor::Logger::kWarn)
       .setThreadNum(4)
       .addListener(bind,port)
       .run();
}
