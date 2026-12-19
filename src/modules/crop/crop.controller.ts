
import type { Request, Response } from "express";
import loadCropFakeData  from "./crop.service.js";

const getAllCrops = async (req: Request, res: Response) => {
  try {
    const crops = await loadCropFakeData();

    res.status(200).send({
      success: true,
      data: crops,
    });
  } catch (error) {
    res.status(500).send({
      success: false,
      message: "Failed to fetch crops",
    });
  }
};

export { getAllCrops };
