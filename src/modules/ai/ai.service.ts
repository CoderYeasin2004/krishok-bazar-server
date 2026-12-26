import { GoogleGenAI } from "@google/genai";
import { batchCollection } from "../batch/batch.model.ts";

const MAX_MESSAGE_LENGTH = 500;

export const generateHarvestAssistantReply = async (message: string) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured");
  }

  const batches = await batchCollection
    .find({ status: "open", availableKg: { $gt: 0 } })
    .project({
      cropName: 1,
      category: 1,
      district: 1,
      harvestDate: 1,
      availableKg: 1,
      pricePerKg: 1,
      minOrderKg: 1,
      deliveryCharge: 1,
      operatorName: 1,
      farmName: 1,
      title: 1,
    })
    .limit(50)
    .toArray();

  const context = batches.map((b: any) => ({
    batchId: b._id?.toString(),
    cropName: b.cropName,
    title: b.title ?? b.cropName,
    category: b.category,
    district: b.district,
    harvestDate: b.harvestDate,
    availableKg: b.availableKg,
    pricePerKg: b.pricePerKg,
    minOrderKg: b.minOrderKg,
    deliveryCharge: b.deliveryCharge,
    operator: b.operatorName,
    farm: b.farmName,
  }));

  const ai = new GoogleGenAI({ apiKey });
  const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
  const response = await ai.models.generateContent({
    model,
    contents: `User message: ${message}\n\nAvailable batches (JSON):\n${JSON.stringify(context)}`,
    config: {
      systemInstruction:
        "You are Krishok Bazar's friendly Harvest Assistant. Help buyers understand crops, harvest batches, ordering, delivery, and payments. Recommend only batches returned by the database. Never invent availability, prices, districts, or harvest dates. Stay focused on agriculture and the Krishok Bazar platform. If a question is unrelated, politely redirect the conversation.",
    },
  });

  const answer = response.text?.trim();
  if (!answer) {
    throw new Error("Empty AI response");
  }

  return answer;
};

export { MAX_MESSAGE_LENGTH };
