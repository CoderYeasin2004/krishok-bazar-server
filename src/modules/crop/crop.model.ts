
import { ObjectId } from "mongodb";
import { db } from "../../config/db.ts";

export interface Crop {
  _id?: ObjectId;
  name: string;
  category:
    | "Fruit"
    | "Vegetable"
    | "Rice & Grain"
    | "Fish"
    | "Honey & Dairy"
    | "Spice";
  image: string;
  season: string;
  description: string;
  isActive: boolean;
  createdAt: Date;
}

export const cropCollection = db.collection<Crop>("crops");