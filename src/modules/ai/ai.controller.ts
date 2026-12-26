import type { Request, Response } from "express";
import { MAX_MESSAGE_LENGTH, generateHarvestAssistantReply } from "./ai.service.ts";

const chat = async (req: Request, res: Response) => {
  try {
    const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";
    if (!message || message.length > MAX_MESSAGE_LENGTH) {
      return res.status(400).send({
        success: false,
        message: `message must be a non-empty string up to ${MAX_MESSAGE_LENGTH} characters.`,
      });
    }

    const answer = await generateHarvestAssistantReply(message);
    return res.status(200).send({
      success: true,
      data: { answer },
    });
  } catch (error) {
    console.error("AI chat error:", error);
    return res.status(500).send({
      success: false,
      message: "Failed to generate assistant response.",
    });
  }
};

export { chat };
