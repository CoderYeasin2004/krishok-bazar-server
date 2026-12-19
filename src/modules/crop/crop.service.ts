import { cropCollection, type Crop } from "./crop.model.ts";

const loadAllCropData = async (): Promise<Crop[]> => {
    const cursor = await cropCollection.find({});
    return cursor.toArray();
}
export default loadAllCropData;


    