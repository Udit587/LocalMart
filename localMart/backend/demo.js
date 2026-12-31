const { MongoMemoryReplSet } = require("mongodb-memory-server-core");
const mongoose = require("mongoose"),
  crypto = require("node:crypto");
async function demo() {
  process.env.NODE_ENV = "development";
  process.env.JWT_KEY = crypto.randomBytes(32).toString("hex");
  const mongo = await MongoMemoryReplSet.create({
    binary: { version: "7.0.24" },
    replSet: {
      count: 1,
      args: process.platform === "win32" ? [] : ["--nounixsocket"],
    },
  });
  await mongoose.connect(mongo.getUri());
  await require("./seed")("local-demo-123");
  const server = require("./src/app").listen(4000, "127.0.0.1", () =>
    console.log("Local demo http://127.0.0.1:4000 • temporary database"),
  );
  async function stop() {
    server.close();
    await mongoose.disconnect();
    await mongo.stop();
  }
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  return stop;
}
module.exports = demo;
if (require.main === module) demo();
