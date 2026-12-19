// import { MongoClient } from 'mongodb';
// import 'dotenv/config'


// const client = new MongoClient(
//     `mongodb+srv://${process.env.DB_USERNAME}:${process.env.DB_PASSWORD}@cluster0.g9tl5ni.mongodb.net/`);

// export async function connectToMongoDB() {
//   try {
//     await client.connect();
//     console.log("You successfully connected to MongoDB!");
//     return client;
//   } catch (err) {
//     console.dir(err);
//   }
// }


// export async function disconnectFromMongoDB() {
//   await client.close();
// }


import dns from "node:dns";
import { MongoClient } from "mongodb";
import "dotenv/config";


dns.setServers(["8.8.8.8", "8.8.4.4"]);

const client = new MongoClient(
  `mongodb+srv://${process.env.DB_USERNAME}:${process.env.DB_PASSWORD}@cluster0.g9tl5ni.mongodb.net/`
);

export async function connectToMongoDB() {
  try {
    await client.connect();
    console.log("You successfully connected to MongoDB!");
    return client;
  } catch (err) {
    console.error("MongoDB connection failed:", err);
    throw err;
  }
}

export const db = client.db("krishok_bazar_DB");

export async function disconnectFromMongoDB() {
  await client.close();
}
